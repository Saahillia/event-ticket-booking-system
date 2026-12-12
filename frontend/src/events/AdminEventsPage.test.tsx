import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { SessionContext } from '../auth/session-context'
import type { AuthSession } from '../auth/auth.api'
import AdminEventsPage from './AdminEventsPage'

const session: AuthSession = {
  user: {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'saahilklia22@gmail.com',
    role: 'ADMIN',
  },
  accessToken: 'admin-token',
  expiresAt: Date.now() + 60_000,
}

const event = {
  id: 'event-1',
  eventCode: 'MUSIC-1',
  name: 'Live music',
  venue: 'Hall',
  category: 'CONCERT',
  startsAt: '2030-01-01T18:00:00.000Z',
  ticketPrice: '19.99',
  availableTickets: 10,
}
const eventPage = { data: [event], meta: { total: 1, page: 1, limit: 50, totalPages: 1 } }

function renderPage(
  endSession = vi.fn(),
  activeSession: AuthSession | null = session,
) {
  return render(
    <MemoryRouter>
      <SessionContext.Provider value={{ session: activeSession, startSession: vi.fn(), endSession }}>
        <AdminEventsPage />
      </SessionContext.Provider>
    </MemoryRouter>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('AdminEventsPage', () => {
  it('loads active upcoming events from the public list endpoint', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(eventPage)))

    renderPage()

    expect(await screen.findByRole('heading', { name: 'Live music' })).toBeInTheDocument()
    expect(screen.getByText('1 Jan 2030, 23:30')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith(
      '/api/events?page=1&limit=50',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
  })

  it('creates an event through the API and refreshes server data', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json(eventPage))
      .mockResolvedValueOnce(Response.json({ ...event, id: 'event-2', name: 'New event' }))
      .mockResolvedValueOnce(Response.json({
        data: [{ ...event, id: 'event-2', name: 'New event' }],
        meta: { total: 1, page: 1, limit: 50, totalPages: 1 },
      }))
    vi.stubGlobal('fetch', fetchMock)

    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Create event' }))
    await user.type(screen.getByLabelText('Event code'), 'NEW-1')
    await user.type(screen.getByLabelText('Event name'), 'New event')
    await user.type(screen.getByLabelText('Venue'), 'New hall')
    await user.selectOptions(screen.getByLabelText('Category'), 'THEATRE')
    await user.type(screen.getByLabelText('Event start time'), '2030-02-03T12:30')
    await user.type(screen.getByLabelText('Ticket price (INR)'), '25.00')
    await user.type(screen.getByLabelText('Available tickets'), '20')
    await user.click(screen.getAllByRole('button', { name: 'Create event' }).at(-1)!)

    expect(await screen.findByText('Event created successfully.')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'New event' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/events',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer admin-token' }),
      }),
    )
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
  })

  it('adds seats and refreshes inventory after success', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json(eventPage))
      .mockResolvedValueOnce(Response.json({ id: event.id, added: 3, availableTickets: 13 }))
      .mockResolvedValueOnce(Response.json({
        data: [{ ...event, availableTickets: 13 }],
        meta: eventPage.meta,
      }))
    vi.stubGlobal('fetch', fetchMock)

    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Add seats' }))
    await user.type(screen.getByLabelText('Seats to add'), '3')
    await user.click(screen.getAllByRole('button', { name: 'Add seats' }).at(-1)!)

    expect(await screen.findByText('Event inventory updated successfully.')).toBeInTheDocument()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/events/event-1/add-seats',
      expect.objectContaining({ body: JSON.stringify({ seats: 3 }) }),
    )
  })

  it('requires confirmation before archiving and refreshes after confirmation', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json(eventPage))
      .mockResolvedValueOnce(Response.json({ id: event.id, message: 'Event archived successfully.' }))
      .mockResolvedValueOnce(Response.json({
        data: [],
        meta: { total: 0, page: 1, limit: 50, totalPages: 0 },
      }))
    vi.stubGlobal('fetch', fetchMock)

    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Archive event' }))
    expect(screen.getByText('Archive Live music?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Confirm archive' }))

    expect(await screen.findByText('Live music was archived.')).toBeInTheDocument()
    expect(await screen.findByText('No upcoming events to manage.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/events/event-1',
      expect.objectContaining({ method: 'DELETE' }),
    )
  })

  it('ends the session when the protected API rejects an expired token', async () => {
    const endSession = vi.fn()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ message: 'Unauthorized' }, { status: 401 })),
    )

    renderPage(endSession)

    await waitFor(() => expect(endSession).toHaveBeenCalledOnce())
  })

  it('does not fetch or mutate admin data for an attendee session', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderPage(vi.fn(), {
      ...session,
      user: { ...session.user, role: 'ATTENDEE' },
    })

    expect(fetchMock).not.toHaveBeenCalled()
  })
})
