import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchMyBookings } from './booking-history.api'

const booking = {
  id: 'booking-1',
  eventId: 'event-1',
  eventName: 'Live music',
  eventStartsAt: '2030-01-01T18:00:00.000Z',
  venue: 'Hall',
  ticketCount: 2,
  unitPriceAtBooking: '19.99',
  totalPrice: '39.98',
  status: 'CONFIRMED',
  bookedAt: '2026-12-01T12:00:00.000Z',
  cancelledAt: null,
}

afterEach(() => vi.unstubAllGlobals())

describe('booking history API', () => {
  it('sends the bearer token and strips fields outside the documented DTO', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({
          data: [{ ...booking, userId: 'another-user', passwordHash: 'secret' }],
          meta: { total: 1, page: 1, limit: 20, totalPages: 1, internal: true },
          internalRequestId: 'private',
        }),
      ),
    )

    const result = await fetchMyBookings('test-token')

    expect(fetch).toHaveBeenCalledWith(
      '/api/bookings/me?page=1&limit=20',
      expect.objectContaining({
        headers: { Authorization: 'Bearer test-token' },
      }),
    )
    expect(result).toEqual({
      data: [booking],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    })
  })

  it('rejects out-of-range pagination before making a request', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchMyBookings('token', 0)).rejects.toThrow('between 1 and 10,000')
    await expect(fetchMyBookings('token', 1, 51)).rejects.toThrow('between 1 and 50')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects malformed history responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ data: [{}], meta: {} })))

    await expect(fetchMyBookings('token')).rejects.toThrow('invalid response')
  })
})
