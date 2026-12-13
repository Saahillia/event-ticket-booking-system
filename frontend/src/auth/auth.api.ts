import type { AuthCredentials } from './auth.types'
import { apiUrl } from '../api/api-url'

export interface AuthUser {
  id: string
  email: string
  role: 'ATTENDEE' | 'ADMIN'
}

interface AuthResponse {
  user: AuthUser
  accessToken: string
}

export interface AuthSession extends AuthResponse {
  expiresAt: number
}

export class AuthApiError extends Error {
  readonly status?: number

  constructor(
    message: string,
    status?: number,
  ) {
    super(message)
    this.name = 'AuthApiError'
    this.status = status
  }
}

export function register(credentials: AuthCredentials): Promise<AuthSession> {
  return authenticate('/api/auth/register', credentials)
}

export function login(credentials: AuthCredentials): Promise<AuthSession> {
  return authenticate('/api/auth/login', credentials)
}

async function authenticate(
  endpoint: string,
  credentials: AuthCredentials,
): Promise<AuthSession> {
  const response = await fetch(apiUrl(endpoint), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  })

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    payload = undefined
  }

  if (!response.ok) {
    throw new AuthApiError(
      readErrorMessage(payload) ?? `Authentication failed (${response.status}).`,
      response.status,
    )
  }

  if (!isAuthResponse(payload)) {
    throw new AuthApiError(
      'The authentication service returned an invalid response.',
      response.status,
    )
  }

  const expiresAt = readTokenExpiry(payload.accessToken)
  if (expiresAt === undefined) {
    throw new AuthApiError(
      'The authentication service returned an invalid or expired token.',
      response.status,
    )
  }

  return {
    user: {
      id: payload.user.id,
      email: payload.user.email,
      role: payload.user.role,
    },
    accessToken: payload.accessToken,
    expiresAt,
  }
}

function isAuthResponse(value: unknown): value is AuthResponse {
  if (!isRecord(value) || !isRecord(value.user)) {
    return false
  }

  return (
    typeof value.user.id === 'string' &&
    UUID_PATTERN.test(value.user.id) &&
    typeof value.user.email === 'string' &&
    value.user.email.length > 0 &&
    (value.user.role === 'ATTENDEE' || value.user.role === 'ADMIN') &&
    typeof value.accessToken === 'string' &&
    value.accessToken.length > 0
  )
}

function readTokenExpiry(token: string): number | undefined {
  const parts = token.split('.')
  if (parts.length !== 3 || parts[1].length === 0) {
    return undefined
  }

  try {
    const base64 = parts[1].replaceAll('-', '+').replaceAll('_', '/')
    const payload = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))) as unknown
    if (!isRecord(payload) || typeof payload.exp !== 'number' || !Number.isSafeInteger(payload.exp)) {
      return undefined
    }

    const expiresAt = payload.exp * 1_000
    return expiresAt > Date.now() ? expiresAt : undefined
  } catch {
    return undefined
  }
}

function readErrorMessage(value: unknown): string | undefined {
  if (!isRecord(value) || !('message' in value)) {
    return undefined
  }
  if (typeof value.message === 'string') {
    return value.message
  }
  if (
    Array.isArray(value.message) &&
    value.message.every((message) => typeof message === 'string')
  ) {
    return value.message.join(' ')
  }
  return undefined
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
