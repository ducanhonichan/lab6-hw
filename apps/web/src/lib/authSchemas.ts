import { z } from 'zod'

export const loginSchema = z.object({
  email: z.email('Invalid email address'),
  password: z.string().min(6, 'Password must have at least 6 characters'),
})

export const registerSchema = loginSchema.extend({
  username: z.string().trim().min(3, 'Username must have at least 3 characters'),
})

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>