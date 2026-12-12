import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import AppFooter from './AppFooter'
import AppNavigation from './AppNavigation'
import { SessionContext } from './auth/session-context'
import type { AuthSession } from './auth/auth.api'

const attendeeSession: AuthSession = {
  user: { id: 'attendee-id', email: 'attendee@example.test', role: 'ATTENDEE' },
  accessToken: 'attendee-token',
  expiresAt: Date.now() + 60_000,
}

const adminSession: AuthSession = {
  user: { id: 'admin-id', email: 'admin@example.test', role: 'ADMIN' },
  accessToken: 'admin-token',
  expiresAt: Date.now() + 60_000,
}

function renderNavigation(session: AuthSession | null) {
  return render(
    <MemoryRouter>
      <SessionContext.Provider
        value={{ session, startSession: vi.fn(), endSession: vi.fn() }}
      >
        <AppNavigation />
        <AppFooter />
      </SessionContext.Provider>
    </MemoryRouter>,
  )
}

describe('role-aware portal navigation', () => {
  it('does not advertise admin management to a signed-in attendee', () => {
    renderNavigation(attendeeSession)

    expect(screen.getByRole('link', { name: 'My bookings' })).toHaveAttribute(
      'href',
      '/my-bookings',
    )
    expect(screen.queryByRole('link', { name: /admin portal|admin sign in|manage events/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /organizer portal/i })).not.toBeInTheDocument()
  })

  it('shows admin management only to an administrator session', () => {
    renderNavigation(adminSession)

    const header = screen.getByRole('banner')
    expect(within(header).getByRole('link', { name: 'Manage events' })).toHaveAttribute(
      'href',
      '/admin/events',
    )
    expect(screen.queryByRole('link', { name: 'Admin sign in' })).not.toBeInTheDocument()
  })

  it('sends anonymous admin users to sign in before role-based redirection', () => {
    renderNavigation(null)

    const adminLinks = screen.getAllByRole('link', { name: 'Admin sign in' })
    expect(adminLinks.length).toBeGreaterThan(0)
    expect(adminLinks.every((link) => link.getAttribute('href') === '/login')).toBe(true)
  })
})
