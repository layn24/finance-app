/**
 * Savings plan math. Integer minor units only; dates are calendar days (YYYY-MM-DD) in
 * Costa Rica time.
 */

/**
 * Monthly contributions left, counting the current month and the target month:
 * today 2026-11-07 → target 2026-11-30 = 1, 2026-12-15 = 2, 2027-06-30 = 8.
 * A past target date gives 0.
 */
export function monthsLeft(today: string, targetDate: string): number {
  if (targetDate < today) return 0
  const [cy, cm] = today.split('-').map(Number) as [number, number]
  const [ty, tm] = targetDate.split('-').map(Number) as [number, number]
  return (ty - cy) * 12 + (tm - cm) + 1
}

/** Whole currency units, rounded up (₡ 12 345,67 → ₡ 12 346). */
const ceilToUnit = (minor: number) => Math.ceil(minor / 100) * 100

export type GoalPlan =
  | { state: 'done'; pct: number }
  | { state: 'no-date'; pct: number; remaining: number }
  | { state: 'overdue'; pct: number; remaining: number }
  | { state: 'on-plan'; pct: number; remaining: number; months: number; monthly: number }

export function goalPlan(
  savedMinor: number,
  targetMinor: number,
  targetDate: string | null,
  today: string,
): GoalPlan {
  const pct = targetMinor > 0 ? Math.floor((Math.max(savedMinor, 0) * 100) / targetMinor) : 0
  const remaining = targetMinor - savedMinor
  if (remaining <= 0) return { state: 'done', pct }
  if (!targetDate) return { state: 'no-date', pct, remaining }
  const months = monthsLeft(today, targetDate)
  if (months === 0) return { state: 'overdue', pct, remaining }
  return {
    state: 'on-plan',
    pct,
    remaining,
    months,
    monthly: ceilToUnit(Math.ceil(remaining / months)),
  }
}
