import { useId, useRef, useState, type FormEvent } from 'react'
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth'
import { auth } from '../lib/firebase'
import { loginSchema, registerSchema } from '../lib/authSchemas'

export function AuthDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null)

  const titleId = useId()
  const emailId = useId()
  const passwordId = useId()
  const usernameId = useId()

  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (pending) return

    setError('')

    const data = new FormData(event.currentTarget)

    const input = {
      email: String(data.get('email') ?? ''),
      password: String(data.get('password') ?? ''),
      username: String(data.get('username') ?? ''),
    }

    const schema = mode === 'login' ? loginSchema : registerSchema
    const result = schema.safeParse(input)

    if (!result.success) {
      setError(result.error.issues[0]?.message ?? 'Invalid input')
      return
    }

    setPending(true)

    try {
      if (mode === 'register') {
        const credential = await createUserWithEmailAndPassword(
          auth,
          input.email,
          input.password,
        )

        await updateProfile(credential.user, {
          displayName: input.username.trim(),
        })
      } else {
        await signInWithEmailAndPassword(
          auth,
          input.email,
          input.password,
        )
      }

      dialogRef.current?.close()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Authentication failed',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError('')
          dialogRef.current?.showModal()
        }}
      >
        Sign in / Register
      </button>

      <dialog ref={dialogRef} aria-labelledby={titleId}>
        <h2 id={titleId}>
          {mode === 'login' ? 'Sign in' : 'Create account'}
        </h2>

        <form onSubmit={handleSubmit} noValidate>
          {mode === 'register' && (
            <div>
              <label htmlFor={usernameId}>Username</label>
              <input
                id={usernameId}
                name="username"
                autoComplete="username"
                required
              />
            </div>
          )}

          <div>
            <label htmlFor={emailId}>Email</label>
            <input
              id={emailId}
              name="email"
              type="email"
              autoComplete="email"
              required
            />
          </div>

          <div>
            <label htmlFor={passwordId}>Password</label>
            <input
              id={passwordId}
              name="password"
              type="password"
              autoComplete={
                mode === 'login'
                  ? 'current-password'
                  : 'new-password'
              }
              required
            />
          </div>

          {error && <p role="alert">{error}</p>}

          <button type="submit" disabled={pending}>
            {pending
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign in'
                : 'Register'}
          </button>

          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setError('')
              setMode(mode === 'login' ? 'register' : 'login')
            }}
          >
            {mode === 'login'
              ? 'Create an account'
              : 'Already have an account?'}
          </button>

          <button
            type="button"
            disabled={pending}
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </button>
        </form>
      </dialog>
    </>
  )
}