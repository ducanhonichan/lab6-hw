import { Router } from 'express'
import { createHash, randomUUID } from 'node:crypto'
import { z } from 'zod'
import { cloudinary } from '../config/cloudinary.js'
import { env } from '../config/env.js'
import { requireAuth } from '../middleware/requireAuth.js'

const router = Router()

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024

const SignUploadSchema = z.strictObject({
  contentType: z.enum([
    'image/jpeg',
    'image/png',
    'image/webp',
  ]),
  size: z.number().int().positive().max(MAX_IMAGE_SIZE),
})

export function getMediaPrefix(uid: string): string {
  const hash = createHash('sha256')
    .update(uid)
    .digest('hex')

  return `lab6_hw/${hash}/`
}

router.post('/sign', requireAuth, (req, res) => {
  const user = res.locals.user

  if (!user) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }

  const result = SignUploadSchema.safeParse(req.body)

  if (!result.success) {
    res.status(400).json({
      error: 'Only JPEG, PNG or WebP images up to 5 MB are allowed',
    })
    return
  }

  const timestamp = Math.floor(Date.now() / 1000)

  const publicId =
    `${getMediaPrefix(user.uid)}${timestamp}-${randomUUID()}`

  const params = {
    timestamp,
    public_id: publicId,
    allowed_formats: 'jpg,jpeg,png,webp',
    overwrite: false,
    type: 'upload',
  }

  const signature = cloudinary.utils.api_sign_request(
    params,
    env.CLOUDINARY_API_SECRET,
  )

  res.set('Cache-Control', 'no-store')

  res.json({
    uploadUrl:
      `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,
    apiKey: env.CLOUDINARY_API_KEY,
    publicId,
    signature,
    ttl: 3600,
    params,
  })
})

export default router