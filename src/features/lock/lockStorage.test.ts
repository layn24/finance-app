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
    localStorage.setItem('lock.timeoutMin', '')
    expect(getLockTimeout()).toBe(5)
  })

  it('never locks by inactivity with "Nunca" (0), but the manual lock still applies', () => {
    const now = 100 * 24 * 60 * 60_000
    setLockTimeout(0)
    expect(getLockTimeout()).toBe(0)
    expect(isInactive(1, now, 0)).toBe(false)
    markActivity(1)
    expect(shouldStartLocked(now)).toBe(false)
    setLockedFlag(true)
    expect(shouldStartLocked(now)).toBe(true)
  })

  it('accepts 60 minutes', () => {
    setLockTimeout(60)
    expect(getLockTimeout()).toBe(60)
    expect(isInactive(0 + 1, 1 + 59 * 60_000, 60)).toBe(false)
    expect(isInactive(1, 1 + 60 * 60_000, 60)).toBe(true)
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
