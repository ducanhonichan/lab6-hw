import { Router } from 'express'
import { z } from 'zod'
import { Post } from '../models/Post.js'
import { cloudinary } from '../config/cloudinary.js'
import { pusher } from '../config/pusher.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { getMediaPrefix, MAX_IMAGE_SIZE } from './media.js'

const router = Router()

const CreatePostSchema = z.strictObject({
  caption: z.string().trim().min(1).max(1000),
  mediaPublicId: z.string().min(1).max(255),
  clientRequestId: z.uuid().optional(),
})

const CloudinaryAssetSchema = z.object({
  public_id: z.string(),
  resource_type: z.literal('image'),
  type: z.literal('upload'),
  format: z.enum(['jpg', 'jpeg', 'png', 'webp']),
  bytes: z.number().int().positive().max(MAX_IMAGE_SIZE),
  secure_url: z.url().refine(
    (value) => value.startsWith('https://'),
  ),
})

function serializePost(post: {
  _id: { toString(): string }
  authorUid: string
  clientRequestId?: string | null
  username: string
  caption: string
  mediaUrl: string
  createdAt: Date
}) {
  return {
    _id: post._id.toString(),
    authorUid: post.authorUid,
    clientRequestId: post.clientRequestId ?? undefined,
    username: post.username,
    caption: post.caption,
    mediaUrl: post.mediaUrl,
    createdAt: post.createdAt.toISOString(),
  }
}

// GET /api/v2/posts
router.get('/', async (_req, res) => {
  const posts = await Post.find()
    .sort({ createdAt: -1, _id: -1 })
    .limit(50)
    .lean()

  res.json(posts.map(serializePost))
})

// POST /api/v2/posts
router.post('/', requireAuth, async (req, res) => {
  const user = res.locals.user

  if (!user) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }

  const result = CreatePostSchema.safeParse(req.body)

  if (!result.success) {
    res.status(400).json({ error: 'Invalid post data' })
    return
  }

  const { caption, mediaPublicId, clientRequestId } = result.data

  if (!mediaPublicId.startsWith(getMediaPrefix(user.uid))) {
    res.status(403).json({
      error: 'You do not own this media asset',
    })
    return
  }

  let asset: unknown

  try {
    asset = await cloudinary.api.resource(mediaPublicId, {
      resource_type: 'image',
      type: 'upload',
    })
  } catch {
    res.status(400).json({
      error: 'Unable to verify uploaded image',
    })
    return
  }

  const media = CloudinaryAssetSchema.safeParse(asset)

  if (
    !media.success ||
    media.data.public_id !== mediaPublicId
  ) {
    res.status(400).json({
      error: 'Invalid image format, size or URL',
    })
    return
  }

  if (await Post.exists({ mediaPublicId })) {
    res.status(409).json({
      error: 'This image has already been submitted',
    })
    return
  }

  const username =
    typeof user.name === 'string' && user.name.trim()
      ? user.name.trim()
      : user.email?.split('@')[0] || user.uid

  const post = await Post.create({
    authorUid: user.uid,
    username,
    caption,
    mediaUrl: media.data.secure_url,
    mediaPublicId,
    ...(clientRequestId ? { clientRequestId } : {}),
  })

  const payload = serializePost(post)

  try {
  await pusher.trigger('lab6-hw-posts', 'inserted', payload)
} catch {
  console.error('Pusher event delivery failed')
}

  res.status(201).json(payload)
})

export default router