import { goalPlan, monthsLeft } from './plan'

describe('monthsLeft', () => {
  it('counts the current and the target month', () => {
    expect(monthsLeft('2026-11-07', '2026-11-30')).toBe(1)
    expect(monthsLeft('2026-11-07', '2026-11-07')).toBe(1)
    expect(monthsLeft('2026-11-07', '2026-12-15')).toBe(2)
    expect(monthsLeft('2026-11-07', '2027-06-30')).toBe(8)
  })

  it('is 0 for past dates', () => {
    expect(monthsLeft('2026-11-07', '2026-11-06')).toBe(0)
    expect(monthsLeft('2026-11-07', '2025-12-31')).toBe(0)
  })
})

describe('goalPlan', () => {
  const today = '2026-11-07'

  it('suggests a monthly contribution rounded up to whole units', () => {
    // ₡1 000 000 target, ₡300 000 saved, 8 months → ₡87 500 per month
    expect(goalPlan(30000000, 100000000, '2027-06-30', today)).toEqual({
      state: 'on-plan',
      pct: 30,
      remaining: 70000000,
      months: 8,
      monthly: 8750000,
    })
    // ₡100 000 left over 3 months → ₡33 333,33… → ₡33 334
    expect(goalPlan(0, 10000000, '2027-01-31', today)).toMatchObject({
      months: 3,
      monthly: 3333400,
    })
  })

  it('never suggests less than what is needed', () => {
    for (const [saved, target, date] of [
      [123, 999999, '2027-03-01'],
      [0, 1, '2026-12-01'],
      [5000, 7777777, '2028-11-30'],
    ] as const) {
      const plan = goalPlan(saved, target, date, today)
      if (plan.state !== 'on-plan') throw new Error('expected on-plan')
      expect(plan.monthly * plan.months).toBeGreaterThanOrEqual(plan.remaining)
      expect(plan.monthly % 100).toBe(0)
    }
  })

  it('reports done, missing date and overdue goals', () => {
    expect(goalPlan(150000, 150000, null, today)).toEqual({ state: 'done', pct: 100 })
    expect(goalPlan(200000, 150000, '2026-01-01', today)).toEqual({ state: 'done', pct: 133 })
    expect(goalPlan(50000, 150000, null, today)).toEqual({
      state: 'no-date',
      pct: 33,
      remaining: 100000,
    })
    expect(goalPlan(50000, 150000, '2026-10-31', today)).toMatchObject({ state: 'overdue' })
  })
})
