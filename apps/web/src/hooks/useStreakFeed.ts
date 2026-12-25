import { useCallback, useEffect, useState } from 'react'
import Pusher from 'pusher-js'
import { fetchMatches } from '../lib/api'
import { mergeMatches } from '../lib/streak'
import { MatchSchema, type Match } from '../types/streak'

export function useStreakFeed() {
  const [matches, setMatches] = useState<Match[]>([])
  const [loading, setLoading] = useState(true)
  const [live, setLive] = useState(false)
  const [error, setError] = useState('')

  const addMatch = useCallback((raw: unknown) => {
    const result = MatchSchema.safeParse(raw)

    if (!result.success) return

    setMatches(previous =>
      mergeMatches(previous, [result.data])
    )
  }, [])

  useEffect(() => {
    let controller: AbortController | undefined
    let disposed = false

    function refreshMatches() {
      controller?.abort()

      const request = new AbortController()
      controller = request

      void fetchMatches(request.signal)
        .then(data => {
          if (!disposed && !request.signal.aborted) {
            setMatches(previous =>
              mergeMatches(previous, data)
            )

            setError('')
          }
        })
        .catch(() => {
          if (!disposed && !request.signal.aborted) {
            setError('Unable to fetch match results.')
          }
        })
        .finally(() => {
          if (!disposed && !request.signal.aborted) {
            setLoading(false)
          }
        })
    }

    refreshMatches()

    const key = import.meta.env.VITE_PUSHER_KEY
    const cluster = import.meta.env.VITE_PUSHER_CLUSTER

    if (!key || !cluster) {
      return () => {
        disposed = true
        controller?.abort()
      }
    }

    const pusher = new Pusher(key, { cluster })

    const channel = pusher.subscribe('lab6-hw-streak')

    function handleSubscribed() {
      if (disposed) return

      setLive(true)
      refreshMatches()
    }

    function handleStateChange(
      state: { current: string }
    ) {
      if (!disposed && state.current !== 'connected') {
        setLive(false)
      }
    }

    channel.bind('match-recorded', addMatch)

    channel.bind(
      'pusher:subscription_succeeded',
      handleSubscribed,
    )

    pusher.connection.bind(
      'state_change',
      handleStateChange,
    )

    return () => {
      disposed = true
      controller?.abort()
      channel.unbind_all()
      pusher.unsubscribe('lab6-hw-streak')
      pusher.connection.unbind(
        'state_change',
        handleStateChange,
      )
      pusher.disconnect()
    }
  }, [addMatch])

  return {
    matches,
    loading,
    live,
    error,
    addMatch,
  }
}
