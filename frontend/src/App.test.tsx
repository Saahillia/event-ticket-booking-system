import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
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

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function tokenExpiringAt(timestamp: number): string {
  const payload = btoa(JSON.stringify({ exp: Math.floor(timestamp / 1000) }))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
  return `e30.${payload}.synthetic-signature`
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('App', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(eventPage)))
  })

  it('loads and displays upcoming events from the public API', async () => {
    renderAt('/')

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
    expect(
      screen.getByText('All times IST (UTC+05:30) · Prices INR'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/your local timezone/i)).not.toBeInTheDocument()
  })

  it('renders the sign-in page when its route is opened directly', () => {
    renderAt('/login')

    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute(
      'href',
      '/register',
    )
  })

  it('renders the registration page when its route is opened directly', () => {
    renderAt('/register')

    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Sign in' }).at(-1)).toHaveAttribute(
      'href',
      '/login',
    )
  })

  it('makes account creation and the admin portal easy to find from discovery', async () => {
    renderAt('/')

    const accountLinks = await screen.findAllByRole('link', { name: 'Create account' })
    expect(accountLinks.some((link) => link.getAttribute('href') === '/register')).toBe(true)
    const adminLinks = screen.getAllByRole('link', { name: 'Admin portal' })
    expect(adminLinks.some((link) => link.getAttribute('href') === '/admin/events')).toBe(true)
  })

  it('requires sign-in before showing private booking history', () => {
    renderAt('/my-bookings')

    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
  })

  it('offers anonymous visitors a sign-in path to reserve tickets', async () => {
    renderAt('/')

    expect(await screen.findByRole('link', { name: 'Sign in to reserve' })).toHaveAttribute(
      'href',
      '/login',
    )
  })

  it('requires an admin session before showing event management', () => {
    renderAt('/admin/events')

    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
  })

  it('shows a working not-found route for unknown URLs', () => {
    renderAt('/route-that-does-not-exist')

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /browse events/i })).toHaveAttribute(
      'href',
      '/',
    )
  })

  it('registers through the API and keeps the issued session in memory', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      response({
        user: {
          id: '00000000-0000-4000-8000-000000000001',
          email: 'attendee@example.com',
          role: 'ATTENDEE',
        },
        accessToken: tokenExpiringAt(Date.now() + 60_000),
      }),
    )
    const user = userEvent.setup()
    const { unmount } = renderAt('/register')

    await user.type(screen.getByLabelText('Email address'), 'attendee@example.com')
    await user.type(screen.getByLabelText('Password'), 'Password123!')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/register',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'attendee@example.com',
          password: 'Password123!',
        }),
      }),
    )
    expect(await screen.findByRole('button', { name: 'Sign out' })).toBeInTheDocument()
    expect(screen.getByText('attendee@example.com')).toBeInTheDocument()
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)

    unmount()
    const reloaded = renderAt('/')
    expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByText('attendee@example.com')).not.toBeInTheDocument()
    reloaded.unmount()
  })

  it('signs in using the API and supports logout without persistent token storage', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce(
      response({
        user: {
          id: '00000000-0000-4000-8000-000000000001',
          email: 'attendee@example.com',
          role: 'ATTENDEE',
        },
        accessToken: tokenExpiringAt(Date.now() + 60_000),
      }),
    )
    const user = userEvent.setup()
    renderAt('/login')

    await user.type(screen.getByLabelText('Email address'), 'attendee@example.com')
    await user.type(screen.getByLabelText('Password'), 'Password123!')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          email: 'attendee@example.com',
          password: 'Password123!',
        }),
      }),
    )
    const signOut = await screen.findByRole('button', { name: 'Sign out' })
    fireEvent.click(signOut)
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('opens the admin workspace after an administrator signs in', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      response({
        user: {
          id: '00000000-0000-4000-8000-000000000022',
          email: 'saahilklia22@gmail.com',
          role: 'ADMIN',
        },
        accessToken: tokenExpiringAt(Date.now() + 60_000),
      }),
    )
    const user = userEvent.setup()
    renderAt('/login')

    await user.type(screen.getByLabelText('Email address'), 'saahilklia22@gmail.com')
    await user.type(screen.getByLabelText('Password'), 'Password123!')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('heading', { name: 'Manage events' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Create event' })).toBeInTheDocument()
  })

  it.each([
    [401, { message: 'Invalid credentials.' }, 'Invalid credentials.'],
    [403, { message: 'Access denied.' }, 'Access denied.'],
    [409, { message: 'User with this email already exists.' }, 'already exists'],
    [429, { message: 'Too many login attempts.' }, 'Too many login attempts.'],
    [200, { user: { email: 'attendee@example.com' } }, 'invalid response'],
  ])(
    'keeps the user signed out when authentication fails or returns invalid data (%i)',
    async (status, payload, errorText) => {
      vi.mocked(fetch).mockResolvedValueOnce(response(payload, status))
      const user = userEvent.setup()
      renderAt('/login')

      await user.type(screen.getByLabelText('Email address'), 'attendee@example.com')
      await user.type(screen.getByLabelText('Password'), 'Password123!')
      await user.click(screen.getByRole('button', { name: 'Sign in' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(errorText)
      expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()
    },
  )

  it('keeps the user signed out and shows a useful message on network failure', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError('Network unavailable.'))
    const user = userEvent.setup()
    renderAt('/login')

    await user.type(screen.getByLabelText('Email address'), 'attendee@example.com')
    await user.type(screen.getByLabelText('Password'), 'Password123!')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable.')
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()
  })

  it('provides a working in-page link to the event search', () => {
    renderAt('/')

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

    renderAt('/')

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

    renderAt('/')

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

    renderAt('/')

    expect(await screen.findByText('Sold out')).toBeInTheDocument()
    expect(screen.getByText('₹1,23,45,678.91')).toBeInTheDocument()
  })

  it('shows a recoverable error and retries the request', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockRejectedValueOnce(new Error('Network unavailable'))
    fetchMock.mockResolvedValueOnce(response(eventPage))
    const user = userEvent.setup()

    renderAt('/')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Network unavailable',
    )
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Global Tech Summit')).toBeInTheDocument()
  })

  it('toggles the filter panel without losing draft values', async () => {
    const user = userEvent.setup()

    renderAt('/')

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

    renderAt('/')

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

    renderAt('/')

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

    renderAt('/')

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
