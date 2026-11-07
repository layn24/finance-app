import {
  compareToPreviousMonth,
  csvCell,
  minorToDecimal,
  monthsEndingAt,
  perDay,
  rankCategories,
  remainingDays,
  spendThroughDay,
  toCsv,
  trendSeries,
  type CategoryLike,
} from './summary'

describe('days and per-day budget', () => {
  it('counts the days left including today', () => {
    expect(remainingDays('2026-11-01', '2026-11-07')).toBe(24)
    expect(remainingDays('2026-11-01', '2026-11-30')).toBe(1)
    expect(remainingDays('2026-10-01', '2026-11-07')).toBe(0) // past
    expect(remainingDays('2026-12-01', '2026-11-07')).toBe(31) // future
  })

  it('splits what is left per day, rounding down', () => {
    expect(perDay(12_000_000, 24)).toBe(500_000)
    expect(perDay(100, 3)).toBe(33)
    expect(perDay(0, 10)).toBeNull()
    expect(perDay(-500, 10)).toBeNull()
    expect(perDay(1000, 0)).toBeNull()
  })
})

describe('compareToPreviousMonth', () => {
  const rows = [
    { day: '2026-10-02', expense_minor: 1_000_000 },
    { day: '2026-10-07', expense_minor: 500_000 },
    { day: '2026-10-08', expense_minor: 9_999_999 }, // after "the same day": not compared
    { day: '2026-10-31', expense_minor: 700_000 },
    { day: '2026-11-01', expense_minor: 1_200_000 },
    { day: '2026-11-07', expense_minor: 600_000 },
    { day: '2026-11-08', expense_minor: 999 }, // future of "today"
  ]

  it('compares up to the same day of last month', () => {
    expect(compareToPreviousMonth(rows, '2026-11-01', '2026-11-07')).toEqual({
      current: 1_800_000,
      previous: 1_500_000,
      day: 7,
      previousDay: 7,
      diff: 300_000,
      pct: 20,
    })
  })

  it('compares whole months for a past month and clamps short months', () => {
    expect(compareToPreviousMonth(rows, '2026-10-01', '2026-11-07')).toMatchObject({
      current: 12_199_999,
      previous: 0,
      day: 31,
      previousDay: 30,
      pct: null, // nothing to compare against
    })
    expect(compareToPreviousMonth([], '2026-03-01', '2026-03-31').previousDay).toBe(28)
  })

  it('sums only the requested month and days', () => {
    expect(spendThroughDay(rows, '2026-10-01', 7)).toBe(1_500_000)
  })
})

describe('rankCategories', () => {
  const cats = new Map<string, CategoryLike>(
    ['Súper', 'Comidas', 'Bus', 'Cine', 'Gym', 'Ropa', 'Regalos'].map((name, i) => [
      `c${i}`,
      { id: `c${i}`, name, color: '#000000', icon: null },
    ]),
  )
  const rows = [
    { category_id: 'c1', spent_minor: 500 },
    { category_id: 'c0', spent_minor: 900 },
    { category_id: null, spent_minor: 300 },
    { category_id: 'c2', spent_minor: 0 }, // no spending → omitted
    { category_id: 'c3', spent_minor: 200 },
    { category_id: 'c4', spent_minor: 100 },
    { category_id: 'c5', spent_minor: 50 },
    { category_id: 'c6', spent_minor: 25 },
  ]

  it('ranks largest first, names uncategorized spending', () => {
    expect(rankCategories(rows, cats).map((r) => [r.name, r.amount])).toEqual([
      ['Súper', 900],
      ['Comidas', 500],
      ['Sin categoría', 300],
      ['Cine', 200],
      ['Gym', 100],
      ['Ropa', 50],
      ['Regalos', 25],
    ])
  })

  it('folds the tail into "Otras" keeping the total', () => {
    const top = rankCategories(rows, cats, 5)
    expect(top.map((r) => r.name)).toEqual([
      'Súper',
      'Comidas',
      'Sin categoría',
      'Cine',
      'Gym',
      'Otras (2)',
    ])
    expect(top.at(-1)?.amount).toBe(75)
    expect(top.reduce((s, r) => s + r.amount, 0)).toBe(2075)
    // Folding a single category would hide it for nothing
    expect(rankCategories(rows.slice(0, 7), cats, 5).map((r) => r.name)).not.toContain('Otras (1)')
  })
})

describe('trendSeries', () => {
  it('builds 6 months ending at the selected one with budget + carry', () => {
    const months = monthsEndingAt('2026-02-01', 6)
    expect(months).toEqual([
      '2025-09-01',
      '2025-10-01',
      '2025-11-01',
      '2025-12-01',
      '2026-01-01',
      '2026-02-01',
    ])
    const series = trendSeries(
      months,
      [
        { month: '2026-01-01', expense_minor: 1_000 },
        { month: '2026-02-01', expense_minor: 2_000 },
      ],
      [
        { month: '2026-02-01', budget_minor: 1_500, carry_minor: 200 },
        { month: '2026-02-01', budget_minor: 500, carry_minor: null },
      ],
    )
    expect(series.at(-1)).toEqual({
      month: '2026-02-01',
      label: 'feb',
      spend: 2_000,
      budget: 2_200,
    })
    expect(series[0]).toMatchObject({ spend: 0, budget: null })
  })
})

describe('CSV', () => {
  it('writes amounts with a dot and no float errors', () => {
    expect(minorToDecimal(1_500_050)).toBe('15000.50')
    expect(minorToDecimal(5)).toBe('0.05')
    expect(minorToDecimal(-1999)).toBe('-19.99')
  })

  it('neutralizes spreadsheet formulas and escapes quotes', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvCell('+50')).toBe(`"'+50"`)
    expect(csvCell('-15000.00', { numeric: true })).toBe('"-15000.00"')
    expect(csvCell('Soda "La Esquina"')).toBe('"Soda ""La Esquina"""')
  })

  it('adds a BOM and CRLF line ends', () => {
    const csv = toCsv(
      ['Fecha', 'Monto'],
      [[{ value: '2026-11-07' }, { value: '15000.00', numeric: true }]],
    )
    expect(csv.charCodeAt(0)).toBe(0xfeff) // BOM so Excel reads UTF-8 (₡, accents)
    const CRLF = String.fromCharCode(13, 10)
    expect(csv.slice(1).split(CRLF)).toEqual(['"Fecha","Monto"', '"2026-11-07","15000.00"', ''])
  })
})
