import { dayKeyToOccurredAt, formatDate, formatDayHeading, monthKey, toLocalDateKey } from './dates'

describe('formatDate', () => {
  it('shows UTC timestamps in Costa Rica time (UTC-6)', () => {
    // 2026-01-01 03:00 UTC is still Dec 31 in Costa Rica.
    expect(formatDate('2026-01-01T03:00:00Z')).toMatch(/31/)
    expect(formatDate('2026-01-01T03:00:00Z')).toMatch(/2025/)
  })
})

describe('local day helpers', () => {
  // 2026-11-08 03:00 UTC = 2026-11-07 21:00 in Costa Rica
  const now = new Date('2026-11-08T03:00:00Z')

  it('computes the Costa Rica calendar day', () => {
    expect(toLocalDateKey(now)).toBe('2026-11-07')
    expect(toLocalDateKey('2026-11-07T05:59:59Z')).toBe('2026-11-06')
    expect(toLocalDateKey('2026-11-07T06:00:00Z')).toBe('2026-11-07')
  })

  it('keeps the current time for today and uses local noon for other days', () => {
    expect(dayKeyToOccurredAt('2026-11-07', now)).toBe(now.toISOString())
    expect(dayKeyToOccurredAt('2026-11-01', now)).toBe('2026-11-01T18:00:00.000Z')
    expect(toLocalDateKey(dayKeyToOccurredAt('2026-11-01', now))).toBe('2026-11-01')
  })

  it('labels today and yesterday', () => {
    expect(formatDayHeading('2026-11-07', now)).toBe('Hoy')
    expect(formatDayHeading('2026-11-06', now)).toBe('Ayer')
    expect(formatDayHeading('2026-11-02', now)).toMatch(/^Lunes, 2 de noviembre$/)
  })

  it('gives the first day of the local month', () => {
    expect(monthKey(new Date('2026-12-01T05:00:00Z'))).toBe('2026-11-01')
    expect(monthKey(new Date('2026-12-01T06:00:00Z'))).toBe('2026-12-01')
  })
})
