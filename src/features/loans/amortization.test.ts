import {
  amortizationSchedule,
  dueDate,
  frenchInstallment,
  monthlyInterest,
  suggestSplit,
} from './amortization'

describe('frenchInstallment (known cases)', () => {
  it.each([
    // [principal, annual rate %, months, expected installment] — standard published values
    [10_000_00, 1200, 12, 888_49], //   $10 000 at 12 % for 1 year
    [200_000_00, 600, 360, 1_199_10], // $200 000 at 6 % for 30 years
    [100_000_00, 500, 360, 536_82], //   $100 000 at 5 % for 30 years
    [25_000_00, 699, 60, 494_91], //     $25 000 at 6.99 % for 5 years
    // ₡5 000 000 at 15 % for 5 years (checked with 60-digit decimal arithmetic: 118 949.6504…)
    [5_000_000_00, 1500, 60, 118_949_65],
  ])('P=%i, rate=%i bps, n=%i → %i', (principal, bps, months, expected) => {
    expect(frenchInstallment(principal, bps, months)).toBe(expected)
  })

  it('divides evenly without interest', () => {
    expect(frenchInstallment(1_200_000_00, 0, 12)).toBe(100_000_00)
    expect(frenchInstallment(100, 0, 3)).toBe(33)
  })

  it('rejects invalid input', () => {
    expect(() => frenchInstallment(0, 1200, 12)).toThrow(RangeError)
    expect(() => frenchInstallment(1000, 1200, 0)).toThrow(RangeError)
    expect(() => frenchInstallment(10.5, 1200, 12)).toThrow(RangeError)
  })
})

describe('amortizationSchedule', () => {
  const schedule = amortizationSchedule({
    principalMinor: 10_000_00,
    annualRateBps: 1200,
    months: 12,
    startDate: '2026-01-31',
  })

  it('matches the first rows of the standard table', () => {
    expect(schedule[0]).toEqual({
      n: 1,
      dueDate: '2026-02-28', // Jan 31 + 1 month, clamped
      payment: 888_49,
      interest: 100_00,
      principal: 788_49,
      balance: 9_211_51,
    })
    expect(schedule[1]).toMatchObject({ interest: 92_12, principal: 796_37, balance: 8_415_14 })
  })

  it('pays off exactly: principal adds up and the balance ends at 0', () => {
    expect(schedule).toHaveLength(12)
    expect(schedule.reduce((s, r) => s + r.principal, 0)).toBe(10_000_00)
    expect(schedule.at(-1)?.balance).toBe(0)
    // Total interest of the standard table: $661.85 (±1 cent of rounding)
    const interest = schedule.reduce((s, r) => s + r.interest, 0)
    expect(Math.abs(interest - 661_85)).toBeLessThanOrEqual(1)
    for (const r of schedule) {
      expect(Number.isInteger(r.payment) && Number.isInteger(r.interest)).toBe(true)
      expect(r.payment).toBe(r.principal + r.interest)
    }
  })

  it('uses the installment the bank charges and stops early when paid off', () => {
    const fast = amortizationSchedule({
      principalMinor: 10_000_00,
      annualRateBps: 1200,
      months: 12,
      startDate: '2026-01-15',
      installmentMinor: 2_000_00,
    })
    expect(fast.length).toBeLessThan(12)
    expect(fast.at(-1)?.balance).toBe(0)
    expect(fast.reduce((s, r) => s + r.principal, 0)).toBe(10_000_00)
  })

  it('stops when the installment does not cover the interest', () => {
    expect(
      amortizationSchedule({
        principalMinor: 10_000_00,
        annualRateBps: 1200,
        months: 12,
        startDate: '2026-01-15',
        installmentMinor: 100_00,
      }),
    ).toEqual([])
  })
})

describe('dates and splits', () => {
  it('computes due dates on the payment day, clamped to the month', () => {
    expect(dueDate('2026-10-15', 1)).toBe('2026-11-15')
    expect(dueDate('2026-10-15', 3, 28)).toBe('2027-01-28')
    expect(dueDate('2026-01-31', 1)).toBe('2026-02-28')
    expect(dueDate('2027-12-31', 2)).toBe('2028-02-29') // leap year
  })

  it('splits a payment into interest and principal', () => {
    expect(monthlyInterest(9_211_51, 1200)).toBe(92_12)
    expect(suggestSplit(888_49, 9_211_51, 1200)).toEqual({ interest: 92_12, principal: 796_37 })
    expect(suggestSplit(900_00, 9_211_51, 1200, 10_00)).toEqual({
      interest: 92_12,
      principal: 797_88,
    })
    // Never more principal than what is owed
    expect(suggestSplit(5_000_00, 1_000_00, 1200)).toEqual({ interest: 10_00, principal: 1_000_00 })
    // No interest loans
    expect(suggestSplit(500_00, 3_500_00, 0)).toEqual({ interest: 0, principal: 500_00 })
  })
})
