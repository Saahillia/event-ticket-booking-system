import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { AuthSession } from './auth.api'
import { SessionContext } from './session-context'

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null)
  useEffect(() => {
    if (!session) {
      return
    }

    const remainingMs = Math.max(session.expiresAt - Date.now(), 0)
    const timeoutId = window.setTimeout(() => setSession(null), remainingMs)
    return () => window.clearTimeout(timeoutId)
  }, [session])

  const value = useMemo(
    () => ({
      session,
      startSession: setSession,
      endSession: () => setSession(null),
    }),
    [session],
  )

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  )
}
