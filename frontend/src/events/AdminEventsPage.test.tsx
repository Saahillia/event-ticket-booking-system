import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router'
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
const attendeeSession: AuthSession = {
  user: {
    id: '00000000-0000-4000-8000-000000000003',
    email: 'attendee@example.test',
    role: 'ATTENDEE',
  },
  accessToken: 'attendee-token',
  expiresAt: Date.now() + 60_000,
}

function CurrentPath() {
  const location = useLocation()
  return <output data-testid="current-path">{location.pathname}</output>
}

function renderPage(
  endSession = vi.fn(),
  activeSession: AuthSession | null = session,
) {
  return render(
    <MemoryRouter>
      <SessionContext.Provider value={{ session: activeSession, startSession: vi.fn(), endSession }}>
        <AdminEventsPage />
        <CurrentPath />
      </SessionContext.Provider>
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  delete (HTMLElement.prototype as unknown as { scrollIntoView?: () => void }).scrollIntoView
})

describe('AdminEventsPage', () => {
  it('redirects a signed-in attendee away without loading the admin workspace', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    renderPage(vi.fn(), attendeeSession)

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/events')
    })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Create event' })).not.toBeInTheDocument()
  })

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

  it('opens the selected event editor in its card, scrolls it into view, and focuses its first field', async () => {
    const user = userEvent.setup()
    const scrollIntoView = vi.fn()
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(eventPage)))

    renderPage()
    const eventList = await screen.findByRole('list', { name: 'Upcoming events to manage' })
    const eventCard = within(eventList).getByRole('listitem')
    await user.click(within(eventCard).getByRole('button', { name: 'Edit event' }))

    const eventCodeField = within(eventCard).getByLabelText('Event code')
    expect(eventCodeField).toHaveFocus()
    expect(scrollIntoView).toHaveBeenCalled()
  })

  it('filters the admin event list by name and category', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json(eventPage))
      .mockResolvedValueOnce(Response.json(eventPage))
    vi.stubGlobal('fetch', fetchMock)

    renderPage()
    await user.type(await screen.findByLabelText('Search managed events'), 'music')
    await user.selectOptions(screen.getByLabelText('Filter managed events by category'), 'CONCERT')
    await user.click(screen.getByRole('button', { name: 'Apply filters' }))

    await waitFor(() => expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/events/search?page=1&limit=50&name=music&category=CONCERT',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    ))
  })

  it('keeps the current admin results visible while a filter refresh is pending', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json(eventPage))
      .mockReturnValueOnce(new Promise<Response>(() => {}))
    vi.stubGlobal('fetch', fetchMock)

    renderPage()
    expect(await screen.findByRole('heading', { name: 'Live music' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Search managed events'), 'new')
    await user.click(screen.getByRole('button', { name: 'Apply filters' }))

    expect(await screen.findByText('Refreshing event list')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Live music' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Upcoming events to manage' })).toHaveAttribute('aria-busy', 'true')
  })

  it('loads and displays archived events in the admin archived-events section', async () => {
    const user = userEvent.setup()
    const archivedEventPage = {
      data: [{ ...event, name: 'Archived music event', archivedAt: '2026-12-11T10:00:00.000Z' }],
      meta: { total: 1, page: 1, limit: 50, totalPages: 1 },
    }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json(eventPage))
      .mockResolvedValueOnce(Response.json(archivedEventPage))
    vi.stubGlobal('fetch', fetchMock)

    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Archived events' }))

    expect(await screen.findByRole('heading', { name: 'Archived music event' })).toBeInTheDocument()
    expect(screen.getByText(/Archived 11 Dec 2026/)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/events/archived?page=1&limit=50',
      expect.objectContaining({ headers: { Authorization: 'Bearer admin-token' }, signal: expect.any(AbortSignal) }),
    )
    expect(screen.queryByRole('button', { name: 'Edit event' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add seats' })).not.toBeInTheDocument()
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

  it('updates an existing event through the protected API and refreshes it', async () => {
    const user = userEvent.setup()
    const updatedEvent = { ...event, name: 'Updated live music' }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json(eventPage))
      .mockResolvedValueOnce(Response.json(updatedEvent))
      .mockResolvedValueOnce(Response.json({
        data: [updatedEvent],
        meta: eventPage.meta,
      }))
    vi.stubGlobal('fetch', fetchMock)

    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Edit event' }))
    const name = screen.getByLabelText('Event name')
    await user.clear(name)
    await user.type(name, updatedEvent.name)
    await user.click(screen.getByRole('button', { name: 'Save event' }))

    expect(await screen.findByText('Event updated successfully.')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: updatedEvent.name })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/events/event-1',
      expect.objectContaining({
        method: 'PUT',
        headers: expect.objectContaining({ Authorization: 'Bearer admin-token' }),
        body: expect.stringContaining('Updated live music'),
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
