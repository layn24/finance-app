import { createContext, useContext } from 'react'

export interface LockContextValue {
  lock: () => void
}

export const LockContext = createContext<LockContextValue | null>(null)

export function useLock(): LockContextValue {
  const ctx = useContext(LockContext)
  if (!ctx) throw new Error('useLock must be used inside <LockGate>')
  return ctx
}
