import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { clearLastSeen } from '@/features/budgets/lastSeen'
import { concealAmounts } from '@/lib/privacy'
import { queryClient } from '@/lib/queryClient'
import { LockContext } from './lock-context'
import {
  getLastActivity,
  getLockTimeout,
  isInactive,
  markActivity,
  setLockedFlag,
  shouldStartLocked,
} from './lockStorage'
import { LockScreen } from './LockScreen'

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
const CHECK_INTERVAL_MS = 10_000
const PERSIST_THROTTLE_MS = 5_000

/**
 * Hides the app after N minutes without interaction (docs/SEGURIDAD.md §3). While locked the
 * app is unmounted and the query cache is cleared, so no financial data stays on screen or in
 * memory.
 */
export function LockGate({ children }: { children: ReactNode }) {
  const [locked, setLocked] = useState(() => shouldStartLocked())
  const lastPersisted = useRef(0)

  const lock = useCallback(() => {
    setLockedFlag(true)
    queryClient.clear()
    clearLastSeen()
    concealAmounts()
    setLocked(true)
  }, [])

  const unlock = useCallback(() => {
    markActivity()
    setLockedFlag(false)
    setLocked(false)
  }, [])

  useEffect(() => {
    if (locked) return
    if (getLastActivity() === null) markActivity()

    const onActivity = () => {
      const now = Date.now()
      if (now - lastPersisted.current < PERSIST_THROTTLE_MS) return
      lastPersisted.current = now
      markActivity(now)
    }
    const check = () => {
      if (isInactive(getLastActivity(), Date.now(), getLockTimeout())) lock()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') check()
      else markActivity() // leaving the app counts as the last interaction
    }

    for (const e of ACTIVITY_EVENTS) window.addEventListener(e, onActivity, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    const id = window.setInterval(check, CHECK_INTERVAL_MS)
    return () => {
      for (const e of ACTIVITY_EVENTS) window.removeEventListener(e, onActivity)
      document.removeEventListener('visibilitychange', onVisibility)
      window.clearInterval(id)
    }
  }, [locked, lock])

  const value = useMemo(() => ({ lock }), [lock])
  if (locked) return <LockScreen onUnlock={unlock} />
  return <LockContext value={value}>{children}</LockContext>
}
