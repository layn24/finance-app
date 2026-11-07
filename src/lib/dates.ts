export const APP_TIME_ZONE = 'America/Costa_Rica'

const dateFmt = new Intl.DateTimeFormat('es-CR', {
  timeZone: APP_TIME_ZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** Formats a UTC timestamp (ISO string or Date) in Costa Rica time. */
export function formatDate(value: string | Date): string {
  return dateFmt.format(typeof value === 'string' ? new Date(value) : value)
}

const keyFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Calendar day (YYYY-MM-DD) of a UTC timestamp in Costa Rica. */
export function toLocalDateKey(value: string | Date): string {
  return keyFmt.format(typeof value === 'string' ? new Date(value) : value)
}

/** Costa Rica is UTC-6 all year (no DST). */
const CR_OFFSET = '-06:00'

/**
 * UTC timestamp to store for a day picked in a form. Today keeps the current time so
 * ordering is natural; other days use local noon (far from any day boundary).
 */
export function dayKeyToOccurredAt(dayKey: string, now: Date = new Date()): string {
  if (dayKey === toLocalDateKey(now)) return now.toISOString()
  return new Date(`${dayKey}T12:00:00${CR_OFFSET}`).toISOString()
}

const headingFmt = new Intl.DateTimeFormat('es-CR', {
  timeZone: 'UTC', // the key is already a local calendar day
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

/** "Hoy", "Ayer" or e.g. "lunes, 3 de noviembre". */
export function formatDayHeading(dayKey: string, now: Date = new Date()): string {
  const today = toLocalDateKey(now)
  if (dayKey === today) return 'Hoy'
  const yesterday = toLocalDateKey(
    new Date(new Date(`${today}T12:00:00${CR_OFFSET}`).getTime() - 86_400_000),
  )
  if (dayKey === yesterday) return 'Ayer'
  const text = headingFmt.format(new Date(`${dayKey}T00:00:00Z`))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** First day (YYYY-MM-01) of the Costa Rica month containing `now`. */
export function monthKey(now: Date = new Date()): string {
  return `${toLocalDateKey(now).slice(0, 7)}-01`
}

/** "2026-11-01" + n months → "YYYY-MM-01" (pure calendar math, no time zones involved). */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number]
  const total = y * 12 + (m - 1) + n
  const year = Math.floor(total / 12)
  const mon = (total % 12) + 1
  return `${year}-${String(mon).padStart(2, '0')}-01`
}

const monthFmt = new Intl.DateTimeFormat('es-CR', {
  timeZone: 'UTC',
  month: 'long',
  year: 'numeric',
})

/** "2026-11-01" → "Noviembre de 2026". */
export function formatMonth(month: string): string {
  const text = monthFmt.format(new Date(`${month}T00:00:00Z`))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Parses a "YYYY-MM" URL param into a month key, or null. */
export function parseMonthParam(value: string | null): string | null {
  if (!value || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return null
  return `${value}-01`
}

/** Days in the month of a "YYYY-MM-01" key. */
export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number) as [number, number]
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

const shortMonthFmt = new Intl.DateTimeFormat('es-CR', { timeZone: 'UTC', month: 'short' })

/** "2026-11-01" → "nov". */
export function formatShortMonth(month: string): string {
  return shortMonthFmt.format(new Date(`${month}T00:00:00Z`)).replace('.', '')
}
