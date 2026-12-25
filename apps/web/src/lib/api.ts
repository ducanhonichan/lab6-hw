import type { User } from 'firebase/auth'
import { z } from 'zod'
import { PostSchema, type Post } from '../types/post'
import { MatchSchema, MatchInputSchema, type Match, type MatchInput } from '../types/streak'

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3001'

const SignedUploadSchema = z.object({
  uploadUrl: z.url(),
  apiKey: z.string(),
  publicId: z.string(),
  signature: z.string(),
  ttl: z.literal(3600),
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
  onProgress?: (percentage: number) => void,
  clientRequestId?: string,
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

  const uploadResponse = await new Promise<unknown>((resolve, reject) => {
    const xhr = new XMLHttpRequest()

    xhr.open('POST', signed.uploadUrl)
    xhr.responseType = 'json'
    xhr.timeout = 120000

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(Math.round((event.loaded / event.total) * 100))
      }
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100)
        resolve(xhr.response)
      } else {
        reject(new Error(`Cloudinary upload failed (${xhr.status})`))
      }
    }

    xhr.onerror = () => reject(new Error('Upload network error.'))
    xhr.ontimeout = () => reject(new Error('Upload timed out.'))
    xhr.onabort = () => reject(new Error('Upload cancelled.'))

    xhr.send(uploadData)
  })

  const uploaded = z.object({
    public_id: z.string(),
    secure_url: z.url(),
  }).parse(uploadResponse)

  if (uploaded.public_id !== signed.publicId) {
    throw new Error('Uploaded asset does not match signed request.')
  }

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
        clientRequestId,
      }),
    },
  )

  return PostSchema.parse(await readJson(postResponse))
}
export async function fetchMatches(
  signal?: AbortSignal,
): Promise<Match[]> {
  const response = await fetch(
    `${API_URL}/api/v2/streak`,
    { signal: signal ?? null },
  )

  return z.array(MatchSchema).parse(
    await readJson(response)
  )
}

export async function createSimulatedMatch(
  user: User,
  input: MatchInput,
): Promise<Match> {
  const data = MatchInputSchema.parse(input)
  const token = await user.getIdToken()

  const response = await fetch(
    `${API_URL}/api/v2/streak/results`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...data,
        clientRequestId: crypto.randomUUID(),
      }),
    },
  )

  return MatchSchema.parse(await readJson(response))
}
