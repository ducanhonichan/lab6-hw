import { useCallback, useEffect, useState } from 'react'
import Pusher from 'pusher-js'
import { PostSchema, type Post } from '../types/post'
import { fetchPosts } from '../lib/api'

function mergePosts(
  current: Post[],
  incoming: Post[],
): Post[] {
  const merged = new Map<string, Post>()

  for (const post of current) {
    merged.set(post._id, post)
  }

  for (const post of incoming) {
    merged.set(post._id, post)
  }

  return Array.from(merged.values()).sort(
    (a, b) =>
      Date.parse(b.createdAt) - Date.parse(a.createdAt),
  )
}

export function useSocialFeed(initialPosts: Post[] = []) {
  const [posts, setPosts] = useState<Post[]>(initialPosts)

  const addPost = useCallback((rawDoc: unknown) => {
    const result = PostSchema.safeParse(rawDoc)

    if (!result.success) return

    const doc = result.data

    setPosts((prev) =>
      prev.some((post) => post._id === doc._id)
        ? prev
        : mergePosts(prev, [doc]),
    )
  }, [])

  useEffect(() => {
    let controller: AbortController | undefined

    function refreshPosts() {
      controller?.abort()

      const request = new AbortController()
      controller = request

      void fetchPosts(request.signal)
        .then((data) => {
          if (!request.signal.aborted) {
            setPosts((prev) => mergePosts(prev, data))
          }
        })
        .catch(() => {
          if (!request.signal.aborted) {
            console.error('Unable to fetch evidence posts')
          }
        })
    }

    refreshPosts()

    const key = import.meta.env.VITE_PUSHER_KEY
    const cluster = import.meta.env.VITE_PUSHER_CLUSTER

    if (!key || !cluster) {
      return () => controller?.abort()
    }

    const pusher = new Pusher(key, { cluster })
    const channel = pusher.subscribe('lab6-hw-posts')

    channel.bind('inserted', addPost)

    channel.bind(
      'pusher:subscription_succeeded',
      refreshPosts,
    )

    return () => {
      controller?.abort()
      channel.unbind_all()
      pusher.unsubscribe('lab6-hw-posts')
      pusher.disconnect()
    }
  }, [addPost])

  return { posts, addPost }
}