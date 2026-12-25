import { useId, useState, type FormEvent } from 'react'

interface EvidenceUploadFormProps {
  onSubmit: (data: FormData) => Promise<void>
}

export function EvidenceUploadForm({
  onSubmit,
}: EvidenceUploadFormProps) {
  const captionId = useId()
  const fileId = useId()

  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (pending) return

    const form = event.currentTarget
    const data = new FormData(form)

    const caption = String(data.get('caption') ?? '').trim()
    const file = data.get('media')

    setError('')

    if (!caption) {
      setError('Caption is required.')
      return
    }

    if (!(file instanceof File) || file.size === 0) {
      setError('Please select an image.')
      return
    }

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ]

    if (!allowedTypes.includes(file.type)) {
      setError('Only JPEG, PNG and WEBP images are allowed.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must not exceed 5 MB.')
      return
    }

    data.set('caption', caption)
    setPending(true)

    try {
      await onSubmit(data)
      form.reset()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Upload failed.',
      )
    } finally {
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
        {pending && (
  <progress
    aria-label="Evidence upload progress"
    className="upload-progress"
  />
)}

        <button type="submit" disabled={pending}>
          {pending ? 'Submitting...' : 'Submit Evidence'}
        </button>
      </form>
    </section>
  )
}