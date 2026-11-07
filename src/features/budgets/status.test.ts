import { budgetStatus, summarizeBudgets } from './status'

describe('budgetStatus', () => {
  it('is ok below 80 %', () => {
    expect(budgetStatus(0, 10000)).toEqual({ state: 'ok', pct: 0 })
    expect(budgetStatus(7999, 10000)).toEqual({ state: 'ok', pct: 79 })
  })

  it('warns from 80 % up to exactly 100 %', () => {
    expect(budgetStatus(8000, 10000)).toEqual({ state: 'warning', pct: 80 })
    expect(budgetStatus(10000, 10000)).toEqual({ state: 'warning', pct: 100 })
  })

  it('is over above 100 %', () => {
    expect(budgetStatus(10001, 10000)).toEqual({ state: 'over', pct: 100 })
    expect(budgetStatus(12400, 10000)).toEqual({ state: 'over', pct: 124 })
  })

  it('handles a zero budget', () => {
    expect(budgetStatus(0, 0)).toEqual({ state: 'ok', pct: 0 })
    expect(budgetStatus(1, 0).state).toBe('over')
  })

  it('stays exact with large amounts', () => {
    // ₡ 99 999 999,99 budget, 1 céntimo below 80 %
    expect(budgetStatus(799999999, 999999999).state).toBe('ok')
    expect(budgetStatus(800000000, 999999999).state).toBe('warning')
  })
})

describe('summarizeBudgets', () => {
  it('adds budget + carry and spent per currency, CRC first', () => {
    const totals = summarizeBudgets([
      { currency: 'USD', budget_minor: 5000, carry_minor: 0, spent_minor: 4321 },
      { currency: 'CRC', budget_minor: 10000000, carry_minor: 8000000, spent_minor: 5200000 },
      { currency: 'CRC', budget_minor: 5000000, carry_minor: null, spent_minor: 6200000 },
    ])
    expect(totals).toEqual([
      { currency: 'CRC', limit: 23000000, spent: 11400000, available: 11600000 },
      { currency: 'USD', limit: 5000, spent: 4321, available: 679 },
    ])
  })
})
