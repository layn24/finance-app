import { formatDate } from './dates'

describe('formatDate', () => {
  it('shows UTC timestamps in Costa Rica time (UTC-6)', () => {
    // 2026-01-01 03:00 UTC is still Dec 31 in Costa Rica.
    expect(formatDate('2026-01-01T03:00:00Z')).toMatch(/31/)
    expect(formatDate('2026-01-01T03:00:00Z')).toMatch(/2025/)
  })
})
