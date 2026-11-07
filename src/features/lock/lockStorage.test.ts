import {
  clearLockState,
  DEFAULT_LOCK_TIMEOUT,
  getLockTimeout,
  isInactive,
  markActivity,
  setLockedFlag,
  setLockTimeout,
  shouldStartLocked,
} from './lockStorage'

beforeEach(() => localStorage.clear())

describe('lock storage', () => {
  it('defaults to 5 minutes and ignores invalid values', () => {
    expect(getLockTimeout()).toBe(DEFAULT_LOCK_TIMEOUT)
    localStorage.setItem('lock.timeoutMin', '7')
    expect(getLockTimeout()).toBe(5)
    setLockTimeout(15)
    expect(getLockTimeout()).toBe(15)
  })

  it('detects inactivity at the timeout boundary', () => {
    expect(isInactive(null, 10_000_000, 5)).toBe(false)
    expect(isInactive(0 + 1, 1 + 5 * 60_000 - 1, 5)).toBe(false)
    expect(isInactive(1, 1 + 5 * 60_000, 5)).toBe(true)
  })

  it('starts locked after a long absence or when the flag is set', () => {
    const now = 100 * 60_000
    expect(shouldStartLocked(now)).toBe(false) // first run: no activity recorded
    markActivity(now - 4 * 60_000)
    expect(shouldStartLocked(now)).toBe(false)
    markActivity(now - 6 * 60_000)
    expect(shouldStartLocked(now)).toBe(true)
    markActivity(now)
    setLockedFlag(true)
    expect(shouldStartLocked(now)).toBe(true)
  })

  it('clears state on sign-out but keeps the preference', () => {
    setLockTimeout(30)
    markActivity(1)
    setLockedFlag(true)
    clearLockState()
    expect(shouldStartLocked(Date.now())).toBe(false)
    expect(getLockTimeout()).toBe(30)
  })
})
