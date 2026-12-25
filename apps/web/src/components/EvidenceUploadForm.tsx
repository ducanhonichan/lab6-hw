import { useId, useRef, useState, type FormEvent } from 'react'
import { z } from 'zod'

interface EvidenceUploadFormProps {
  onSubmit: (
    data: FormData,
    onProgress: (percentage: number) => void,
  ) => Promise<void>
}

const EvidenceSchema = z.object({
  caption: z.string().trim()
    .min(1, 'Caption is required.')
    .max(1000, 'Caption must not exceed 1000 characters.'),
  media: z.instanceof(File)
    .refine(file => file.size > 0, 'Please select an image.')
    .refine(
      file => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type),
      'Only JPEG, PNG and WEBP images are allowed.',
    )
    .refine(
      file => file.size <= 5 * 1024 * 1024,
      'Image size must not exceed 5 MB.',
    ),
})

export function EvidenceUploadForm({ onSubmit }: EvidenceUploadFormProps) {
  const captionId = useId()
  const fileId = useId()

  const busy = useRef(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [pending, setPending] = useState(false)
  const [progress, setProgress] = useState(0)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (busy.current) return

    const form = event.currentTarget
    const data = new FormData(form)

    setError('')
    setSuccess('')

    const result = EvidenceSchema.safeParse({
      caption: data.get('caption'),
      media: data.get('media'),
    })

    if (!result.success) {
      setError(result.error.issues[0]?.message ?? 'Invalid evidence.')
      return
    }

    data.set('caption', result.data.caption)

    busy.current = true
    setPending(true)
    setProgress(0)

    try {
      await onSubmit(data, setProgress)
      form.reset()
      setSuccess('Evidence submitted successfully.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.')
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  return (
    <section className="upload-panel">
      <h2>Submit Evidence</h2>

      <form onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor={captionId}>Caption</label>
          <textarea
            id={captionId}
            name="caption"
            placeholder="Describe your evidence..."
            maxLength={1000}
            required
          />
        </div>

        <div>
          <label htmlFor={fileId}>Evidence image</label>
          <input
            id={fileId}
            name="media"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
          />
        </div>

        {error && <p role="alert">{error}</p>}
        {success && <p role="status">{success}</p>}

        {pending && (
          <div>
            <progress
              aria-label="Evidence upload progress"
              className="upload-progress"
              value={progress}
              max={100}
            />
            <p role="status">
              {progress === 100
                ? 'Saving evidence...'
                : `Uploading image: ${progress}%`}
            </p>
          </div>
        )}

        <button type="submit" disabled={pending}>
          {pending ? 'Submitting...' : 'Submit Evidence'}
        </button>
      </form>
    </section>
  )
}
