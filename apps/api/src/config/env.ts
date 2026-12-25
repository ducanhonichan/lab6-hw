import 'dotenv/config'
import { z } from 'zod'

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),

  HOST: z.enum(['127.0.0.1', '0.0.0.0']).default('127.0.0.1'),

  CORS_ORIGIN: z.url(),

  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),

  FIREBASE_SERVICE_ACCOUNT_PATH: z.string().min(1),

  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),

  PUSHER_APP_ID: z.string().min(1),
  PUSHER_KEY: z.string().min(1),
  PUSHER_SECRET: z.string().min(1),
  PUSHER_CLUSTER: z.string().min(1),
})

const result = EnvSchema.safeParse(process.env)

if (!result.success) {
  console.error(
    'Invalid environment variables:',
    result.error.issues.map((issue) => issue.path.join('.')),
  )

  throw new Error('Invalid backend configuration')
}

export const env = result.data