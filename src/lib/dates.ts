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
