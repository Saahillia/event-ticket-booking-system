import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchEvents } from './events.api'

const page = {
  data: [
    {
      id: 'event-1',
      eventCode: 'TECH-2026',
      name: 'Global Tech Summit',
      venue: 'Convention Hall',
      category: 'CONFERENCE',
      startsAt: '2026-12-15T18:00:00.000Z',
      ticketPrice: '99.50',
      availableTickets: 25,
    },
  ],
  meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
}

describe('fetchEvents', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('uses the public list endpoint when no filters are provided', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => page,
    })
    vi.stubGlobal('fetch', fetchMock)

    await fetchEvents({ page: 1, limit: 20 }, new AbortController().signal)

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events?page=1&limit=20',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
  })

  it('uses the configured API origin for production requests', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.test')
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => page,
    })
    vi.stubGlobal('fetch', fetchMock)

    await fetchEvents({ page: 1, limit: 20 }, new AbortController().signal)

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.test/api/events?page=1&limit=20',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
  })

  it('rejects malformed event data instead of treating it as a valid page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ data: [{ ...page.data[0], category: 'UNKNOWN' }], meta: page.meta }),
      }),
    )

    await expect(
      fetchEvents({ page: 1, limit: 20 }, new AbortController().signal),
    ).rejects.toThrow('The event service returned an invalid response.')
  })
})
