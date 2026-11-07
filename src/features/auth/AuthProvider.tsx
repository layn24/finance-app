import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { supabase } from '@/lib/supabase'
import { AuthContext, type AuthContextValue } from './auth-context'
import { resolveAuthStatus, type AuthStatus } from './authStatus'

interface State {
  status: AuthStatus
  email: string | null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading', email: null })
  const seq = useRef(0)

  const refresh = useCallback(async () => {
    const run = ++seq.current
    const {
      data: { session },
    } = await supabase.auth.getSession()
    const aal = session ? (await supabase.auth.mfa.getAuthenticatorAssuranceLevel()).data : null
    // Ignore stale results when auth events arrive back to back.
    if (run !== seq.current) return
    setState({
      status: resolveAuthStatus(Boolean(session), aal),
      email: session?.user.email ?? null,
    })
  }, [])

  useEffect(() => {
    void refresh()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      // Calling supabase.auth inside this callback can deadlock its internal lock: defer.
      setTimeout(() => void refresh(), 0)
    })
    return () => subscription.unsubscribe()
  }, [refresh])

  const value = useMemo<AuthContextValue>(() => ({ ...state, refresh }), [state, refresh])
  return <AuthContext value={value}>{children}</AuthContext>
}
