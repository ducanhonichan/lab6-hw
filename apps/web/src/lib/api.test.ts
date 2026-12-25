import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchPosts } from './api'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Evidence API', () => {
  it('returns an empty feed successfully', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify([]), {
          status: 200,
        }),
      ),
    )

    expect(await fetchPosts()).toEqual([])
  })

  it('rejects malformed server data', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify([{ caption: 'Invalid' }]), {
          status: 200,
        }),
      ),
    )

    await expect(fetchPosts()).rejects.toThrow()
  })

  it('handles server errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ error: 'Server unavailable' }),
          { status: 503 },
        ),
      ),
    )

    await expect(fetchPosts()).rejects.toThrow(
      'Server unavailable',
    )
  })

  it('passes the cancellation signal to fetch', async () => {
    const controller = new AbortController()

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
      }),
    )

    vi.stubGlobal('fetch', mockFetch)

    await fetchPosts(controller.signal)

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/v2/posts'),
      { signal: controller.signal },
    )
  })
})