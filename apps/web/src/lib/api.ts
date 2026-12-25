import type { User } from 'firebase/auth'
import { z } from 'zod'
import { PostSchema, type Post } from '../types/post'

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3001'

const SignedUploadSchema = z.object({
  uploadUrl: z.url(),
  apiKey: z.string(),
  publicId: z.string(),
  signature: z.string(),
  params: z.object({
    timestamp: z.number(),
    public_id: z.string(),
    allowed_formats: z.string(),
    overwrite: z.boolean(),
    type: z.string(),
  }),
})

async function readJson(response: Response): Promise<unknown> {
  const data: unknown = await response.json()

  if (!response.ok) {
    const result = z.object({
      error: z.string(),
    }).safeParse(data)

    throw new Error(
      result.success
        ? result.data.error
        : `Request failed (${response.status})`,
    )
  }

  return data
}

export async function fetchPosts(
  signal?: AbortSignal,
): Promise<Post[]> {
  const response = await fetch(`${API_URL}/api/v2/posts`, {
    signal: signal ?? null,
  })

  return z.array(PostSchema).parse(await readJson(response))
}

export async function createEvidencePost(
  user: User,
  file: File,
  caption: string,
): Promise<Post> {
  const token = await user.getIdToken()

  // 1. Request a signed upload
  const signResponse = await fetch(
    `${API_URL}/api/v2/media/sign`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        contentType: file.type,
        size: file.size,
      }),
    },
  )

  const signed = SignedUploadSchema.parse(
    await readJson(signResponse),
  )

  // 2. Upload directly to Cloudinary
  const uploadData = new FormData()

  uploadData.append('file', file)
  uploadData.append('api_key', signed.apiKey)
  uploadData.append('signature', signed.signature)

  for (const [key, value] of Object.entries(signed.params)) {
    uploadData.append(key, String(value))
  }

  const uploadResponse = await fetch(signed.uploadUrl, {
    method: 'POST',
    body: uploadData,
  })

  if (!uploadResponse.ok) {
    throw new Error(
      `Cloudinary upload failed (${uploadResponse.status})`,
    )
  }

  const uploaded = z.object({
    public_id: z.string(),
    secure_url: z.url(),
  }).parse(await uploadResponse.json())

  // 3. Persist evidence metadata
  const postResponse = await fetch(
    `${API_URL}/api/v2/posts`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        caption,
        mediaPublicId: uploaded.public_id,
      }),
    },
  )

  return PostSchema.parse(await readJson(postResponse))
}