import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SessionProvider } from './session'
import { useSession } from './session-context'

function SessionControls() {
  const { session, startSession, endSession } = useSession()

  return (
    <div>
      <button
        onClick={() =>
          startSession({
            user: {
              id: '00000000-0000-4000-8000-000000000001',
              email: 'attendee@example.com',
              role: 'ATTENDEE',
            },
            accessToken: 'synthetic-access-token',
            expiresAt: Date.now() + 1_000,
          })
        }
        type="button"
      >
        Start session
      </button>
      <button onClick={endSession} type="button">
        End session
      </button>
      <output>{session?.user.email ?? 'Signed out'}</output>
    </div>
  )
}

describe('SessionProvider', () => {
  it('clears the in-memory session when its access token expires', async () => {
    vi.useFakeTimers()
    try {
      render(
        <SessionProvider>
          <SessionControls />
        </SessionProvider>,
      )

      fireEvent.click(screen.getByRole('button', { name: 'Start session' }))
      expect(screen.getByText('attendee@example.com')).toBeInTheDocument()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1_000)
      })

      expect(screen.getByText('Signed out')).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('clears a session immediately when the user signs out', () => {
    render(
      <SessionProvider>
        <SessionControls />
      </SessionProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Start session' }))
    fireEvent.click(screen.getByRole('button', { name: 'End session' }))

    expect(screen.getByText('Signed out')).toBeInTheDocument()
  })
})
