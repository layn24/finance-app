import { addMonths, daysInMonth, formatShortMonth } from '@/lib/dates'

/**
 * Pure calculations for the Resumen screen. Amounts are integer minor units; days are
 * Costa Rica calendar days ("YYYY-MM-DD").
 */

const dayOf = (date: string) => Number(date.slice(8, 10))
const monthOf = (date: string) => `${date.slice(0, 7)}-01`

/**
 * Days left to spend in `month`, counting today: the current month → today..end;
 * a future month → all its days; a past month → 0.
 */
export function remainingDays(month: string, today: string): number {
  const current = monthOf(today)
  if (month < current) return 0
  if (month > current) return daysInMonth(month)
  return daysInMonth(month) - dayOf(today) + 1
}

/** What can be spent per remaining day (rounded down), or null when nothing is left. */
export function perDay(availableMinor: number, days: number): number | null {
  if (days <= 0 || availableMinor <= 0) return null
  return Math.floor(availableMinor / days)
}

export interface DailyRow {
  day: string
  expense_minor: number | null
}

/** Expenses from day 1 through `lastDay` of `month`. */
export function spendThroughDay(rows: DailyRow[], month: string, lastDay: number): number {
  return rows
    .filter((r) => monthOf(r.day) === month && dayOf(r.day) <= lastDay)
    .reduce((s, r) => s + (r.expense_minor ?? 0), 0)
}

export interface Comparison {
  current: number
  previous: number
  /** Last day compared in each month (the previous one is clamped to its length). */
  day: number
  previousDay: number
  diff: number
  /** Whole percent change, or null when the previous month had no spending. */
  pct: number | null
}

/**
 * Spending so far this month vs. the same point of the previous month. For a past month the
 * whole month is compared.
 */
export function compareToPreviousMonth(rows: DailyRow[], month: string, today: string): Comparison {
  const day = monthOf(today) === month ? dayOf(today) : daysInMonth(month)
  const prevMonth = addMonths(month, -1)
  const previousDay = Math.min(day, daysInMonth(prevMonth))
  const current = spendThroughDay(rows, month, day)
  const previous = spendThroughDay(rows, prevMonth, previousDay)
  const diff = current - previous
  return {
    current,
    previous,
    day,
    previousDay,
    diff,
    pct: previous > 0 ? Math.round((diff * 100) / previous) : null,
  }
}

export interface CategoryLike {
  id: string
  name: string
  color: string | null
  icon: string | null
}

export interface RankedCategory {
  key: string
  categoryId: string | null
  name: string
  color: string | null
  icon: string | null
  amount: number
}

/**
 * Categories by spending, largest first. With `top`, the tail folds into one "Otras" row
 * (only when at least two categories would fold; a single one is shown as itself).
 */
export function rankCategories(
  rows: { category_id: string | null; spent_minor: number | null }[],
  categories: Map<string, CategoryLike>,
  top?: number,
): RankedCategory[] {
  const ranked = rows
    .filter((r) => (r.spent_minor ?? 0) > 0)
    .map((r) => {
      const c = r.category_id ? categories.get(r.category_id) : undefined
      return {
        key: r.category_id ?? 'none',
        categoryId: r.category_id,
        name: c?.name ?? 'Sin categoría',
        color: c?.color ?? null,
        icon: c?.icon ?? null,
        amount: r.spent_minor ?? 0,
      }
    })
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'es'))
  if (top === undefined || ranked.length <= top + 1) return ranked
  const rest = ranked.slice(top)
  return [
    ...ranked.slice(0, top),
    {
      key: 'others',
      categoryId: null,
      name: `Otras (${rest.length})`,
      color: null,
      icon: 'ellipsis',
      amount: rest.reduce((s, r) => s + r.amount, 0),
    },
  ]
}

export interface TrendPoint {
  month: string
  label: string
  spend: number
  /** Budget limit (budget + carry) for the month, or null when there was no budget. */
  budget: number | null
}

/** The `count` months ending at `month`, oldest first. */
export function monthsEndingAt(month: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addMonths(month, i - count + 1))
}

export function trendSeries(
  months: string[],
  monthly: { month: string; expense_minor: number | null }[],
  budgets: { month: string; budget_minor: number; carry_minor: number | null }[],
): TrendPoint[] {
  return months.map((month) => {
    const ofMonth = budgets.filter((b) => b.month === month)
    return {
      month,
      label: formatShortMonth(month),
      spend: monthly
        .filter((m) => m.month === month)
        .reduce((s, m) => s + (m.expense_minor ?? 0), 0),
      budget: ofMonth.length
        ? ofMonth.reduce((s, b) => s + b.budget_minor + (b.carry_minor ?? 0), 0)
        : null,
    }
  })
}

// ---------------------------------------------------------------------------
// CSV export
// ---------------------------------------------------------------------------

/** Minor units → "15000.50" (dot decimal, no grouping) using string math only. */
export function minorToDecimal(amountMinor: number): string {
  const sign = amountMinor < 0 ? '-' : ''
  const raw = Math.abs(amountMinor).toString().padStart(3, '0')
  return `${sign}${raw.slice(0, -2)}.${raw.slice(-2)}`
}

/**
 * One CSV cell. Text that a spreadsheet would run as a formula (=, +, -, @, tab, CR) gets a
 * leading apostrophe; every cell is quoted with inner quotes doubled.
 */
export function csvCell(value: string, { numeric = false } = {}): string {
  const safe = !numeric && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}

/** Byte order mark: tells Excel the file is UTF-8 (₡ and accents). */
const BOM = String.fromCharCode(0xfeff)
/** CSV line end (RFC 4180). */
const CRLF = String.fromCharCode(13, 10)

/** Rows → CSV with a UTF-8 BOM (so Excel shows ₡ and accents) and CRLF line ends. */
export function toCsv(header: string[], rows: { value: string; numeric?: boolean }[][]): string {
  const lines = [
    header.map((h) => csvCell(h)).join(','),
    ...rows.map((r) => r.map((c) => csvCell(c.value, { numeric: c.numeric })).join(',')),
  ]
  return BOM + lines.join(CRLF) + CRLF
}
