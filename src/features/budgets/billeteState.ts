import { toLocalDateKey } from '@/lib/dates'

/** How the month is going, as painted on the billete (Inicio). */
export type BilleteState = 'ok' | 'tight' | 'over'

export const BILLETE_LABEL: Record<BilleteState, string> = {
  ok: 'Vas bien',
  tight: 'Vas justo',
  over: 'Te pasaste',
}

interface Input {
  /** Budget available this month (budget + carry), minor units. */
  limit: number
  /** Spent so far, minor units. */
  spent: number
  /** Day of the month (1-based) and days in the month. */
  day: number
  days: number
}

/**
 * over: spent > limit. tight: ≥ 80 % used, or spending runs more than 10 % ahead of the
 * share of the month already gone (spent/limit > 1.1 × day/days). ok otherwise.
 * Integer math only (cross-multiplied).
 */
export function billeteState({ limit, spent, day, days }: Input): BilleteState {
  if (limit <= 0) return spent > 0 ? 'over' : 'ok'
  if (spent > limit) return 'over'
  if (spent * 100 >= limit * 80) return 'tight'
  if (spent * days * 10 > limit * day * 11) return 'tight'
  return 'ok'
}

export interface MonthProgress {
  day: number
  days: number
  when: 'past' | 'current' | 'future'
}

/** Progress through a given month (YYYY-MM-01): complete if past, day 1 if future. */
export function monthProgressFor(month: string, now: Date = new Date()): MonthProgress {
  const today = monthProgress(now)
  const current = toLocalDateKey(now).slice(0, 7)
  const key = month.slice(0, 7)
  if (key === current) return { ...today, when: 'current' }
  const days = new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0)).getUTCDate()
  return key < current ? { day: days, days, when: 'past' } : { day: 1, days, when: 'future' }
}

/** Day of the month and month length, on the Costa Rica calendar. */
export function monthProgress(now: Date = new Date()): { day: number; days: number } {
  const key = toLocalDateKey(now) // YYYY-MM-DD
  const y = Number(key.slice(0, 4))
  const m = Number(key.slice(5, 7))
  return { day: Number(key.slice(8, 10)), days: new Date(Date.UTC(y, m, 0)).getUTCDate() }
}
