import type { Currency } from '@/lib/money'

export type BudgetState = 'ok' | 'warning' | 'over'

export interface BudgetStatus {
  state: BudgetState
  /** Whole percent used (may exceed 100). */
  pct: number
}

/** ok < 80 %, warning 80–100 %, over > 100 %. Integer math only. */
export function budgetStatus(spentMinor: number, limitMinor: number): BudgetStatus {
  if (limitMinor <= 0)
    return { state: spentMinor > 0 ? 'over' : 'ok', pct: spentMinor > 0 ? 100 : 0 }
  const pct = Math.floor((spentMinor * 100) / limitMinor)
  if (spentMinor > limitMinor) return { state: 'over', pct }
  if (spentMinor * 100 >= limitMinor * 80) return { state: 'warning', pct }
  return { state: 'ok', pct }
}

export const STATE_LABEL: Record<BudgetState, string> = {
  ok: 'Vas bien',
  warning: 'Cerca del límite',
  over: 'Te pasaste',
}

export interface BudgetRowLike {
  currency: Currency
  budget_minor: number
  carry_minor: number | null
  spent_minor: number | null
}

/** Available limit for a row = budget + carried over amount. */
export const limitOf = (r: BudgetRowLike) => r.budget_minor + (r.carry_minor ?? 0)

export interface BudgetTotals {
  currency: Currency
  limit: number
  spent: number
  /** limit − spent (negative when exceeded). */
  available: number
}

/** Totals per currency (CRC first). */
export function summarizeBudgets(rows: BudgetRowLike[]): BudgetTotals[] {
  const map = new Map<Currency, BudgetTotals>()
  for (const r of rows) {
    const t = map.get(r.currency) ?? { currency: r.currency, limit: 0, spent: 0, available: 0 }
    t.limit += limitOf(r)
    t.spent += r.spent_minor ?? 0
    t.available = t.limit - t.spent
    map.set(r.currency, t)
  }
  return [...map.values()].sort((a, b) =>
    a.currency === 'CRC' ? -1 : b.currency === 'CRC' ? 1 : 0,
  )
}
