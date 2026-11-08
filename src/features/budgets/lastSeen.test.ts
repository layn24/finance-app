import { beforeEach, describe, expect, it } from 'vitest'

import { clearLastSeen, rememberSeen, takeLastSeen } from './lastSeen'

describe('lastSeen (in-memory only)', () => {
  beforeEach(() => clearLastSeen())

  it('returns nothing the first time a value is seen', () => {
    expect(takeLastSeen('note:CRC:2026-11-01', 28_000_000)).toBeUndefined()
  })

  it('returns the previous value once it changed, then follows the new one', () => {
    rememberSeen('note:CRC:2026-11-01', 28_000_000)
    expect(takeLastSeen('note:CRC:2026-11-01', 26_000_000)).toBe(28_000_000)
    expect(takeLastSeen('note:CRC:2026-11-01', 26_000_000)).toBeUndefined()
  })

  it('returns nothing when the value did not change', () => {
    rememberSeen('k', 5)
    expect(takeLastSeen('k', 5)).toBeUndefined()
  })

  it('forgets everything on clear (lock / sign-out)', () => {
    rememberSeen('k', 5)
    clearLastSeen()
    expect(takeLastSeen('k', 9)).toBeUndefined()
  })
})
