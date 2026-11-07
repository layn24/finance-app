import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'

import { FullScreenLoader } from '@/components/FullScreenLoader'
import { LockGate } from '@/features/lock/LockGate'
import { useAuth } from './auth-context'
import { pathForStatus, type AuthStatus } from './authStatus'

interface FromState {
  from?: string
}

/** Only same-app paths: never "//host" or absolute URLs. */
function safeFrom(state: unknown): string | undefined {
  const from = (state as FromState | null)?.from
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')
    ? from
    : undefined
}

/** Protected area: requires an aal2 session; then applies the inactivity lock. */
export function RequireAal2() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullScreenLoader />
  if (status !== 'ready') {
    return (
      <Navigate
        to={pathForStatus[status]}
        replace
        state={{ from: location.pathname + location.search } satisfies FromState}
      />
    )
  }
  return (
    <LockGate>
      <Outlet />
    </LockGate>
  )
}

/** Login / MFA screens: only shown in their own step; otherwise go where the status says. */
export function AuthStep({ step, children }: { step: AuthStatus; children: ReactNode }) {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullScreenLoader />
  if (status !== step) {
    const from = safeFrom(location.state)
    const to = status === 'ready' ? (from ?? '/') : pathForStatus[status]
    return <Navigate to={to} replace state={{ from } satisfies FromState} />
  }
  return children
}
