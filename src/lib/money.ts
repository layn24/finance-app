import { amountsHidden } from './privacy'

export const CURRENCIES = ['CRC', 'USD'] as const
export type Currency = (typeof CURRENCIES)[number]

/** Minor units per major unit (céntimos / cents). Both CRC and USD use 2 decimals. */
const MINOR_FACTOR: Record<Currency, number> = { CRC: 100, USD: 100 }

const formatters = new Map<Currency, Intl.NumberFormat>()

function formatter(currency: Currency): Intl.NumberFormat {
  let f = formatters.get(currency)
  if (!f) {
    f = new Intl.NumberFormat('es-CR', { style: 'currency', currency })
    formatters.set(currency, f)
  }
  return f
}

const crcWhole = new Intl.NumberFormat('es-CR', {
  style: 'currency',
  currency: 'CRC',
  maximumFractionDigits: 0,
})

/** Typographic minus (U+2212) instead of the hyphen Intl emits, so every negative matches. */
const minus = (s: string) => s.replace(/^-/, '−')

/** Shown instead of an amount in "modo privado": no sign and no hint of its length. */
export const MASK = '••••'
const SYMBOL: Record<Currency, string> = { CRC: '₡', USD: '$' }
export function maskedMoney(currency: string): string {
  return `${SYMBOL[currency as Currency] ?? currency}\u00a0${MASK}`
}

/**
 * Formats an integer amount in minor units. Money is never stored as floats;
 * the only division happens here, for display. Whole colones drop ",00" (céntimos only
 * show when there are some); USD always keeps its cents.
 */
export function formatMoney(amountMinor: number, currency: Currency): string {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError(`amountMinor must be a safe integer, got ${amountMinor}`)
  }
  if (amountsHidden()) return maskedMoney(currency)
  if (currency === 'CRC' && amountMinor % MINOR_FACTOR.CRC === 0) {
    return minus(crcWhole.format(amountMinor / MINOR_FACTOR.CRC))
  }
  return minus(formatter(currency).format(amountMinor / MINOR_FACTOR[currency]))
}

/**
 * For headline numbers (the billete): CRC without céntimos, truncated toward zero so it never
 * shows more than there is; USD keeps its cents (they matter there).
 */
export function formatMoneyHeadline(amountMinor: number, currency: Currency): string {
  if (currency !== 'CRC') return formatMoney(amountMinor, currency)
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError(`amountMinor must be a safe integer, got ${amountMinor}`)
  }
  if (amountsHidden()) return maskedMoney(currency)
  const whole = Math.trunc(amountMinor / MINOR_FACTOR.CRC)
  return minus(crcWhole.format(whole === 0 ? 0 : whole))
}

/**
 * Parses user input like "1 234,56", "1.234,56" or "1234.5" into integer minor units
 * using string arithmetic (no float multiplication). Returns null if invalid.
 * Rule: 1–2 digits after the last "," or "." are decimals; groups of exactly 3 are thousands.
 */
export function parseMoneyInput(input: string, currency: Currency): number | null {
  const digits = MINOR_FACTOR[currency].toString().length - 1
  const cleaned = input.replace(/[\s\u00a0₡$]/g, '')
  const match = /^(-)?(\d{1,3}(?:[.,]\d{3})*|\d+)(?:[.,](\d+))?$/.exec(cleaned)
  if (!match) return null
  const [, sign, intRaw = '', fracRaw = ''] = match
  if (fracRaw.length > digits) return null
  const intPart = intRaw.replace(/[.,]/g, '')
  const value = Number(intPart + fracRaw.padEnd(digits, '0'))
  if (!Number.isSafeInteger(value)) return null
  return sign ? -value : value
}

export const CURRENCY_SYMBOL: Record<Currency, string> = { CRC: '₡', USD: '$' }

/** Minor units → editable text ("15000", "15000,5" → "15000,50"), string arithmetic only. */
export function minorToInput(amountMinor: number, currency: Currency): string {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError(`amountMinor must be a safe integer, got ${amountMinor}`)
  }
  const digits = MINOR_FACTOR[currency].toString().length - 1
  const sign = amountMinor < 0 ? '-' : ''
  const raw = Math.abs(amountMinor)
    .toString()
    .padStart(digits + 1, '0')
  const int = raw.slice(0, -digits)
  const frac = raw.slice(-digits)
  return /^0+$/.test(frac) ? `${sign}${int}` : `${sign}${int},${frac}`
}

/**
 * Display-only formatter for a reference amount in another currency (EUR, MXN…) imported from
 * an email, in hundredths of the unit. These never become balances.
 */
export function formatForeign(hundredths: number, code: string): string {
  if (amountsHidden()) return maskedMoney(code)
  const whole = Math.trunc(hundredths / 100)
  const cents = String(hundredths % 100).padStart(2, '0')
  try {
    return new Intl.NumberFormat('es-CR', { style: 'currency', currency: code }).format(
      Number(`${whole}.${cents}`),
    )
  } catch {
    return `${code} ${whole}.${cents}`
  }
}
