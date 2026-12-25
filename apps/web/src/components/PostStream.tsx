import { useState } from 'react'
import type { Post } from '../types/post'

interface PostProps {
  post: Post
}

function PostCard({ post }: PostProps) {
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
    <article className="post-card">
      <header>
        <h3>{post.username}</h3>

        <time dateTime={post.createdAt}>
          {new Date(post.createdAt).toLocaleString()}
        </time>
      </header>

      <p>{post.caption}</p>

      <img
        src={post.mediaUrl}
        alt={post.caption}
        loading="lazy"
      />

      <div className="post-actions">
        <button
          type="button"
          aria-pressed={liked}
          aria-label={liked ? 'Unlike post' : 'Like post'}
          onClick={() => setLiked((prev) => !prev)}
        >
          {liked ? 'Liked' : 'Like'}
        </button>

        <button
          type="button"
          aria-pressed={verified}
          aria-label="Toggle local verification"
          onClick={() => setVerified((prev) => !prev)}
        >
          {verified ? 'Verified' : 'Verify'}
        </button>

        <button
          type="button"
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
}

export function PostStream({ posts }: PostStreamProps) {
  if (posts.length === 0) {
    return <p role="status">No evidence posts yet.</p>
  }

  return (
    <section aria-label="Evidence posts">
      {posts.map((post) => (
        <PostCard key={post._id} post={post} />
      ))}
    </section>
  )
}