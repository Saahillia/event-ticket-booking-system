import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const eventPage = {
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

function response(body: unknown, ok = true) {
  return new Response(JSON.stringify(body), {
    status: ok ? 200 : 400,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('App', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(eventPage)))
  })

  it('loads and displays upcoming events from the public API', async () => {
    render(<App />)

    expect(
      await screen.findByRole('heading', {
        name: 'Find your next great experience.',
      }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Global Tech Summit')).toBeInTheDocument()
    expect(screen.getByText('Convention Hall')).toBeInTheDocument()
    expect(screen.getByText('15 Dec 2026, 23:30')).toBeInTheDocument()
    expect(screen.getByText('₹99.50')).toBeInTheDocument()
    expect(screen.getByText('25 tickets available')).toBeInTheDocument()
  })

  it('provides a working in-page link to the event search', () => {
    render(<App />)

    expect(
      screen.getByRole('link', { name: 'Browse upcoming events' }),
    ).toHaveAttribute('href', '#events')
    expect(document.getElementById('events')).toBeInTheDocument()
  })

  it('announces loading while the initial request is pending', async () => {
    let resolveResponse!: (value: Response) => void
    const pendingResponse = new Promise<Response>((resolve) => {
      resolveResponse = resolve
    })
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(pendingResponse))

    render(<App />)

    expect(screen.getByRole('status')).toHaveTextContent('Loading events')
    resolveResponse(response(eventPage))
    expect(await screen.findByText('Global Tech Summit')).toBeInTheDocument()
  })

  it('shows an empty state when no upcoming events are available', async () => {
    vi.mocked(fetch).mockResolvedValue(
      response({
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      }),
    )

    render(<App />)

    expect(
      await screen.findByText('No upcoming events found.'),
    ).toBeInTheDocument()
  })

  it('shows sold-out events and exact INR values', async () => {
    vi.mocked(fetch).mockResolvedValue(
      response({
        ...eventPage,
        data: [
          {
            ...eventPage.data[0],
            ticketPrice: '12345678.91',
            availableTickets: 0,
          },
        ],
      }),
    )

    render(<App />)

    expect(await screen.findByText('Sold out')).toBeInTheDocument()
    expect(screen.getByText('₹1,23,45,678.91')).toBeInTheDocument()
  })

  it('shows a recoverable error and retries the request', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockRejectedValueOnce(new Error('Network unavailable'))
    fetchMock.mockResolvedValueOnce(response(eventPage))
    const user = userEvent.setup()

    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Network unavailable',
    )
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Global Tech Summit')).toBeInTheDocument()
  })

  it('toggles the filter panel without losing draft values', async () => {
    const user = userEvent.setup()

    render(<App />)

    await screen.findByText('Global Tech Summit')
    const toggle = screen.getByRole('button', { name: 'Filters' })
    const eventNameInput = screen.getByLabelText('Event name')
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(eventNameInput).not.toBeVisible()

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(eventNameInput).toBeVisible()
    await user.type(eventNameInput, 'Tech')

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(eventNameInput).not.toBeVisible()

    await user.click(toggle)
    expect(eventNameInput).toBeVisible()
    expect(eventNameInput).toHaveValue('Tech')
  })

  it('submits filters to the search endpoint', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(response(eventPage))
    fetchMock.mockResolvedValueOnce(response(eventPage))
    const user = userEvent.setup()

    render(<App />)

    await screen.findByText('Global Tech Summit')
    await user.click(screen.getByRole('button', { name: 'Filters' }))
    await user.type(await screen.findByLabelText('Event name'), 'Tech')
    await user.selectOptions(screen.getByLabelText('Category'), 'CONFERENCE')
    await user.click(screen.getByRole('button', { name: 'Search events' }))

    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringContaining('/api/events/search?'),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
    const searchUrl = new URL(
      String(fetchMock.mock.calls.at(-1)?.[0]),
      'http://localhost',
    )
    expect(searchUrl.searchParams.get('name')).toBe('Tech')
    expect(searchUrl.searchParams.get('category')).toBe('CONFERENCE')
  })

  it('loads the next result page when pagination is used', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      response({
        ...eventPage,
        meta: { total: 21, page: 1, limit: 20, totalPages: 2 },
      }),
    )
    fetchMock.mockResolvedValueOnce(
      response({
        ...eventPage,
        meta: { total: 21, page: 2, limit: 20, totalPages: 2 },
      }),
    )
    const user = userEvent.setup()

    render(<App />)

    expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/events?page=2&limit=20',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
  })

  it('validates inverted price ranges before making a request', async () => {
    const fetchMock = vi.mocked(fetch)
    const user = userEvent.setup()

    render(<App />)

    await screen.findByRole('heading', {
      name: 'Find your next great experience.',
    })
    await user.click(screen.getByRole('button', { name: 'Filters' }))
    const initialRequestCount = fetchMock.mock.calls.length
    await user.type(screen.getByLabelText('Minimum price'), '100')
    await user.type(screen.getByLabelText('Maximum price'), '50')
    await user.click(screen.getByRole('button', { name: 'Search events' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Minimum price must not exceed maximum price.',
    )
    expect(fetchMock).toHaveBeenCalledTimes(initialRequestCount)
  })
})
