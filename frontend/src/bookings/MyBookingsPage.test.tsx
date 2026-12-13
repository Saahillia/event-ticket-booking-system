import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { SessionContext } from '../auth/session-context'
import type { AuthSession } from '../auth/auth.api'
import MyBookingsPage from './MyBookingsPage'

const session: AuthSession = {
  user: {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'saahilklia22@gmail.com',
    role: 'ATTENDEE',
  },
  accessToken: 'synthetic-token',
  expiresAt: Date.now() + 60_000,
}

const history = {
  data: [
    {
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
    },
  ],
  meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
}

function renderPage(endSession = vi.fn()) {
  return render(
    <MemoryRouter>
      <SessionContext.Provider
        value={{ session, startSession: vi.fn(), endSession }}
      >
        <MyBookingsPage />
      </SessionContext.Provider>
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('MyBookingsPage', () => {
  it('loads the current attendee bookings with a bearer token', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(history)))

    renderPage()

    expect(await screen.findByRole('heading', { name: 'Live music' })).toBeInTheDocument()
    expect(screen.getByText('booking-1')).toBeInTheDocument()
    expect(screen.getByText('1 Jan 2030, 23:30')).toBeInTheDocument()
    expect(screen.getByText('₹39.98')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith(
      '/api/bookings/me?page=1&limit=20',
      expect.objectContaining({
        headers: { Authorization: 'Bearer synthetic-token' },
      }),
    )
  })

  it('shows the empty state and a route to event discovery', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } }),
      ),
    )

    renderPage()

    expect(await screen.findByText('No bookings yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse upcoming events' })).toHaveAttribute('href', '/events')
  })

  it('does not offer cancellation after an event has started', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({
          ...history,
          data: [{ ...history.data[0], eventStartsAt: '2020-01-01T18:00:00.000Z' }],
        }),
      ),
    )

    renderPage()

    expect(await screen.findByRole('heading', { name: 'Live music' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
  })

  it('confirms cancellation, calls the API, and refreshes history', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json(history))
      .mockResolvedValueOnce(Response.json({
        id: 'booking-1',
        status: 'CANCELLED',
        cancelledAt: '2026-12-12T12:00:00.000Z',
        message: 'Booking successfully cancelled. Tickets returned to inventory.',
      }))
      .mockResolvedValueOnce(Response.json({
        data: [{ ...history.data[0], status: 'CANCELLED', cancelledAt: '2026-12-12T12:00:00.000Z' }],
        meta: history.meta,
      }))
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/bookings/booking-1/cancel',
      expect.objectContaining({
        method: 'POST',
        headers: { Authorization: 'Bearer synthetic-token' },
      }),
    )
    expect(await screen.findByText('Cancelled')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
  })

  it('does not call the cancellation endpoint when confirmation is declined', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn().mockResolvedValue(Response.json(history))
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(window, 'confirm').mockReturnValue(false)

    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows server errors and allows retry', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ message: 'Booking history unavailable.' }, { status: 503 }))
      .mockResolvedValueOnce(Response.json(history))
    vi.stubGlobal('fetch', fetchMock)

    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent('Booking history unavailable.')
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: 'Live music' })).toBeInTheDocument()
  })

  it('clears the session after a server 401 response', async () => {
    const endSession = vi.fn()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ message: 'Unauthorized' }, { status: 401 })),
    )

    renderPage(endSession)

    await waitFor(() => expect(endSession).toHaveBeenCalledOnce())
  })
})
