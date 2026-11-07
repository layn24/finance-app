/**
 * Inactivity lock state lives in localStorage so a reload or reopening the PWA cannot skip it.
 * It holds no user data: only a timeout preference, a timestamp, a flag and a counter.
 */
/** Minutes; 0 = never lock automatically ("Bloquear ahora" still works). */
export const LOCK_TIMEOUT_OPTIONS = [1, 5, 15, 30, 60, 0] as const
export const NEVER_LOCK = 0
export type LockTimeoutMinutes = (typeof LOCK_TIMEOUT_OPTIONS)[number]
export const DEFAULT_LOCK_TIMEOUT: LockTimeoutMinutes = 5
/** Failed unlock attempts before signing out. */
export const MAX_UNLOCK_ATTEMPTS = 5

const KEY_TIMEOUT = 'lock.timeoutMin'
const KEY_ACTIVITY = 'lock.lastActivity'
const KEY_LOCKED = 'lock.locked'
const KEY_FAILED = 'lock.failedAttempts'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Storage blocked: the lock still works in memory for this page.
  }
}

export function getLockTimeout(): LockTimeoutMinutes {
  const raw = read(KEY_TIMEOUT)
  if (raw === null || raw.trim() === '') return DEFAULT_LOCK_TIMEOUT
  const n = Number(raw)
  return (LOCK_TIMEOUT_OPTIONS as readonly number[]).includes(n)
    ? (n as LockTimeoutMinutes)
    : DEFAULT_LOCK_TIMEOUT
}

export function setLockTimeout(min: LockTimeoutMinutes): void {
  write(KEY_TIMEOUT, String(min))
}

export function isInactive(lastActivity: number | null, now: number, timeoutMin: number): boolean {
  if (timeoutMin === NEVER_LOCK) return false
  return lastActivity !== null && now - lastActivity >= timeoutMin * 60_000
}

export function getLastActivity(): number | null {
  const n = Number(read(KEY_ACTIVITY))
  return Number.isFinite(n) && n > 0 ? n : null
}

export function markActivity(now = Date.now()): void {
  write(KEY_ACTIVITY, String(now))
}

/** True if the app must start locked (flag set, or idle too long since the last visit). */
export function shouldStartLocked(now = Date.now()): boolean {
  return read(KEY_LOCKED) === '1' || isInactive(getLastActivity(), now, getLockTimeout())
}

export function setLockedFlag(locked: boolean): void {
  write(KEY_LOCKED, locked ? '1' : null)
}

export function getFailedAttempts(): number {
  const n = Number(read(KEY_FAILED))
  return Number.isInteger(n) && n > 0 ? n : 0
}

export function setFailedAttempts(n: number): void {
  write(KEY_FAILED, n > 0 ? String(n) : null)
}

/** On sign-out. Keeps the timeout preference. */
export function clearLockState(): void {
  write(KEY_ACTIVITY, null)
  write(KEY_LOCKED, null)
  write(KEY_FAILED, null)
}
