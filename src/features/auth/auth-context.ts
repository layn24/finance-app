import { createContext, useContext } from 'react'

import type { AuthStatus } from './authStatus'

export interface AuthContextValue {
  status: AuthStatus
  email: string | null
  /** Re-reads the session and assurance level (e.g. right after an MFA verification). */
  refresh: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
