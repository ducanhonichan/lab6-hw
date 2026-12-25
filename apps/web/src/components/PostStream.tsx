import { useState } from 'react'
import type { Post } from '../types/post'

interface PostProps {
  post: Post
  pending: boolean
}

function PostCard({ post, pending }: PostProps) {
  const [liked, setLiked] = useState(false)
  const [verified, setVerified] = useState(false)
  const [shareStatus, setShareStatus] = useState('')

  async function handleShare() {
    try {
      await navigator.clipboard.writeText(post.mediaUrl)
      setShareStatus('Media link copied!')
    } catch {
      setShareStatus('Unable to copy link.')
    }
  }

  return (
    <article className="post-card" aria-busy={pending}>
      <header>
        <h3>{post.username}</h3>

        <time dateTime={post.createdAt}>
          {new Date(post.createdAt).toLocaleString()}
        </time>
      </header>

      {pending && <p role="status">Uploading - awaiting confirmation...</p>}
      <p>{post.caption}</p>

      <img
        src={post.mediaUrl}
        alt={post.caption}
        loading="lazy"
      />

      <div className="post-actions">
        <button
          type="button"
          disabled={pending}
          aria-pressed={liked}
          aria-label={liked ? 'Unlike post' : 'Like post'}
          onClick={() => setLiked((prev) => !prev)}
        >
          {liked ? 'Liked' : 'Like'}
        </button>

        <button
          type="button"
          disabled={pending}
          aria-pressed={verified}
          aria-label="Toggle local verification"
          onClick={() => setVerified((prev) => !prev)}
        >
          {verified ? 'Verified' : 'Verify'}
        </button>

        <button
          type="button"
          disabled={pending}
          aria-label="Copy media link"
          onClick={handleShare}
        >
          Share
        </button>
      </div>

      {shareStatus && <p role="status">{shareStatus}</p>}
    </article>
  )
}

interface PostStreamProps {
  posts: Post[]
  pendingId?: string | undefined
}

export function PostStream({ posts, pendingId }: PostStreamProps) {
  if (posts.length === 0) {
    return <p role="status">No evidence posts yet.</p>
  }

  return (
    <section aria-label="Evidence posts">
      {posts.map((post) => (
        <PostCard key={post._id} post={post} pending={post._id === pendingId} />
      ))}
    </section>
  )
}