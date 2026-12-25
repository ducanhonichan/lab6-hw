import { useState } from 'react'
import { signOut } from 'firebase/auth'
import { AuthDialog } from './components/AuthDialog'
import { StoriesStrip } from './components/StoriesStrip'
import { EvidenceUploadForm } from './components/EvidenceUploadForm'
import { PostStream } from './components/PostStream'
import { StreakTracker } from './components/StreakTracker'
import { useAuth } from './hooks/useAuth'
import { useSocialFeed } from './hooks/useSocialFeed'
import { auth } from './lib/firebase'
import { createEvidencePost } from './lib/api'
import type { Post } from './types/post'
import './App.css'

const stories = [
  {
    _id: 'story-1',
    username: 'Community',
    title: 'Community Updates',
    description: 'Follow the latest community submissions.',
  },
  {
    _id: 'story-2',
    username: 'Evidence',
    title: 'Evidence Collection',
    description: 'Submit and organize relevant evidence.',
  },
  {
    _id: 'story-3',
    username: 'Moderation',
    title: 'Evidence Review',
    description: 'Review submitted posts and their context.',
  },
]

function App() {
  const { user, loading } = useAuth()
  const { posts, addPost } = useSocialFeed()
  const [error, setError] = useState('')
  const [pendingPost, setPendingPost] = useState<Post | null>(null)

  const visiblePosts = pendingPost && !posts.some(
    post =>
      post.authorUid === pendingPost.authorUid &&
      post.clientRequestId === pendingPost.clientRequestId
  )
    ? [pendingPost, ...posts]
    : posts

  async function handleSignOut() {
    setError('')

    try {
      await signOut(auth)
    } catch {
      setError('Unable to sign out. Please try again.')
    }
  }

  async function handleEvidenceSubmit(data: FormData, onProgress: (percentage: number) => void) {
    if (!user) {
      throw new Error('Please sign in first.')
    }

    const file = data.get('media')

    if (!(file instanceof File)) {
      throw new Error('Invalid image.')
    }

    const caption = String(data.get('caption') ?? '').trim()

    const clientRequestId = crypto.randomUUID()
    const previewUrl = URL.createObjectURL(file)

    setPendingPost({
      _id: `pending-${clientRequestId}`,
      authorUid: user.uid,
      clientRequestId,
      username: user.displayName?.trim() || user.email?.split('@')[0] || user.uid,
      caption,
      mediaUrl: previewUrl,
      createdAt: new Date().toISOString(),
    })

    try {
      const post = await createEvidencePost(
        user,
        file,
        caption,
        onProgress,
        clientRequestId,
      )

      addPost(post)
    } finally {
      setPendingPost(null)
      URL.revokeObjectURL(previewUrl)
    }
  }

  return (
    <main className="app">
      <header className="app-header">
        <h1>Lab 6 – Social Evidence Platform</h1>
        <p>React 19 · TypeScript · Firebase · Zod</p>

        {loading ? (
          <p role="status">Checking authentication...</p>
        ) : user ? (
          <div className="user-info">
            <p>Signed in as: {user.email}</p>

            <button type="button" onClick={handleSignOut} disabled={pendingPost !== null}>
              Sign out
            </button>
          </div>
        ) : (
          <AuthDialog />
        )}

        {error && <p role="alert">{error}</p>}
      </header>

      <StreakTracker user={user} />

      <StoriesStrip stories={stories} />

      {user ? (
        <EvidenceUploadForm onSubmit={handleEvidenceSubmit} />
      ) : (
        <p>Please sign in to submit evidence.</p>
      )}

      <h2>Evidence Feed</h2>
      <PostStream posts={visiblePosts} pendingId={pendingPost?._id} />
    </main>
  )
}

export default App