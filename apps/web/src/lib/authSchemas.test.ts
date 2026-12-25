import { describe, expect, it } from 'vitest'
import { loginSchema, registerSchema } from './authSchemas'

describe('Authentication validation', () => {
  it('accepts valid login credentials', () => {
    const result = loginSchema.safeParse({
      email: 'student@example.com',
      password: 'test123',
    })

    expect(result.success).toBe(true)
  })

  it('rejects an invalid email', () => {
    const result = loginSchema.safeParse({
      email: 'invalid-email',
      password: 'test123',
    })

    expect(result.success).toBe(false)
  })

  it('rejects a short password', () => {
    const result = loginSchema.safeParse({
      email: 'student@example.com',
      password: '123',
    })

    expect(result.success).toBe(false)
  })

  it('rejects a whitespace-only username', () => {
    const result = registerSchema.safeParse({
      username: '   ',
      email: 'student@example.com',
      password: 'test123',
    })

    expect(result.success).toBe(false)
  })

  it('accepts a valid registration', () => {
    const result = registerSchema.safeParse({
      username: 'Student',
      email: 'student@example.com',
      password: 'test123',
    })

    expect(result.success).toBe(true)
  })
})
