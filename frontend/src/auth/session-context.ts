import { createContext, useContext } from 'react'
import type { AuthSession } from './auth.api'

interface SessionContextValue {
  session: AuthSession | null
  startSession: (session: AuthSession) => void
  endSession: () => void
}

export const SessionContext =
  createContext<SessionContextValue | undefined>(undefined)

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext)
  if (!value) {
    throw new Error('useSession must be used inside SessionProvider.')
  }
  return value
}
