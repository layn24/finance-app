import { describe, expect, it } from 'vitest'

import { billeteState, monthProgress } from './billeteState'

describe('billeteState', () => {
  it('is "over" once spending passes the limit', () => {
    expect(billeteState({ limit: 100_000, spent: 100_001, day: 3, days: 30 })).toBe('over')
  })

  it('is "tight" at 80 % or more of the limit, whatever the day', () => {
    expect(billeteState({ limit: 100_000, spent: 80_000, day: 29, days: 30 })).toBe('tight')
  })

  it('is "tight" when spending runs more than 10 % ahead of the month', () => {
    // Day 10 of 30 = 33 % of the month; 40 % spent is ahead of pace.
    expect(billeteState({ limit: 100_000, spent: 40_000, day: 10, days: 30 })).toBe('tight')
  })

  it('is "ok" when spending keeps pace with the month', () => {
    expect(billeteState({ limit: 100_000, spent: 35_000, day: 10, days: 30 })).toBe('ok')
    expect(billeteState({ limit: 100_000, spent: 0, day: 1, days: 30 })).toBe('ok')
  })

  it('treats any spending without a limit as over', () => {
    expect(billeteState({ limit: 0, spent: 1, day: 5, days: 30 })).toBe('over')
    expect(billeteState({ limit: 0, spent: 0, day: 5, days: 30 })).toBe('ok')
  })
})

describe('monthProgress', () => {
  it('returns the Costa Rica day of the month and the month length', () => {
    // 2026-11-08 03:00 UTC is still 7 November in Costa Rica (UTC-6).
    expect(monthProgress(new Date('2026-11-08T03:00:00Z'))).toEqual({ day: 7, days: 30 })
    expect(monthProgress(new Date('2026-02-15T18:00:00Z'))).toEqual({ day: 15, days: 28 })
  })
})
