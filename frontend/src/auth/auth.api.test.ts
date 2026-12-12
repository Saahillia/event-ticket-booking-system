import { afterEach, describe, expect, it, vi } from 'vitest'
import { login } from './auth.api'

function tokenExpiringAt(timestamp: number): string {
  const payload = btoa(JSON.stringify({ exp: Math.floor(timestamp / 1_000) }))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
  return `e30.${payload}.synthetic-signature`
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('auth API', () => {
  it('keeps only allowlisted user and token fields from the response', async () => {
    const expiresAt = Math.floor((Date.now() + 60_000) / 1_000) * 1_000
    const accessToken = tokenExpiringAt(expiresAt)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            user: {
              id: '00000000-0000-4000-8000-000000000001',
              email: 'attendee@example.com',
              role: 'ATTENDEE',
              passwordHash: 'unexpected-sensitive-field',
            },
            accessToken,
            internalSessionId: 'unexpected-session-field',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    )

    const result = await login({
      email: 'attendee@example.com',
      password: 'Password123!',
    })

    expect(result).toEqual({
      user: {
        id: '00000000-0000-4000-8000-000000000001',
        email: 'attendee@example.com',
        role: 'ATTENDEE',
      },
      accessToken,
      expiresAt,
    })
  })
})
