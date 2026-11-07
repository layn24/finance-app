import { addMonths } from '@/lib/dates'

/**
 * French amortization (fixed installment) with exact integer math.
 *
 * Money is never a float (CLAUDE.md): amounts are integer minor units and the monthly rate
 * is the rational bps / 120 000 (annual basis points ÷ 10 000 ÷ 12). Powers are computed with
 * BigInt, so (1 + r)^n is exact and the only rounding is to the nearest minor unit, half up —
 * the same rounding banks show on their schedules.
 */
const RATE_DEN = 120_000n

/** n / d rounded half up (n, d > 0). */
function roundDiv(n: bigint, d: bigint): bigint {
  return (2n * n + d) / (2n * d)
}

/** Monthly interest on a balance, rounded to the minor unit. */
export function monthlyInterest(balanceMinor: number, annualRateBps: number): number {
  if (balanceMinor <= 0 || annualRateBps <= 0) return 0
  return Number(roundDiv(BigInt(balanceMinor) * BigInt(annualRateBps), RATE_DEN))
}

/**
 * Fixed monthly installment: P · r · (1+r)^n / ((1+r)^n − 1).
 * With r = bps / D this is exactly P · bps · (D+bps)^n / (D · ((D+bps)^n − D^n)).
 */
export function frenchInstallment(
  principalMinor: number,
  annualRateBps: number,
  months: number,
): number {
  if (!Number.isSafeInteger(principalMinor) || principalMinor <= 0) {
    throw new RangeError('principal must be a positive integer')
  }
  if (!Number.isInteger(months) || months <= 0) throw new RangeError('months must be > 0')
  const P = BigInt(principalMinor)
  const n = BigInt(months)
  if (annualRateBps <= 0) return Number(roundDiv(P, n))
  const bps = BigInt(annualRateBps)
  const a = (RATE_DEN + bps) ** n
  const b = RATE_DEN ** n
  return Number(roundDiv(P * bps * a, RATE_DEN * (a - b)))
}

const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate()

/**
 * Due date of installment `k` (1-based): k months after the start date, on `paymentDay`
 * (or the start date's day), clamped to the length of the month (Jan 31 → Feb 28).
 */
export function dueDate(startDate: string, k: number, paymentDay?: number | null): string {
  const month = addMonths(`${startDate.slice(0, 7)}-01`, k)
  const [y, m] = month.split('-').map(Number) as [number, number]
  const wanted = paymentDay ?? Number(startDate.slice(8, 10))
  const day = Math.min(wanted, daysInMonth(y, m))
  return `${month.slice(0, 8)}${String(day).padStart(2, '0')}`
}

export interface ScheduleRow {
  n: number
  dueDate: string
  payment: number
  interest: number
  principal: number
  /** Balance after this payment. */
  balance: number
}

export interface ScheduleInput {
  principalMinor: number
  annualRateBps: number
  months: number
  startDate: string
  paymentDay?: number | null
  /** Installment the bank actually charges; defaults to the computed French installment. */
  installmentMinor?: number | null
}

/**
 * Full schedule. The last row absorbs rounding so the balance ends exactly at 0. If the given
 * installment does not even cover the interest, the schedule stops (it would never amortize).
 */
export function amortizationSchedule(input: ScheduleInput): ScheduleRow[] {
  const { principalMinor, annualRateBps, months, startDate, paymentDay } = input
  const payment = input.installmentMinor ?? frenchInstallment(principalMinor, annualRateBps, months)
  const rows: ScheduleRow[] = []
  let balance = principalMinor
  for (let k = 1; k <= months && balance > 0; k++) {
    const interest = monthlyInterest(balance, annualRateBps)
    let principal = payment - interest
    if (principal <= 0) break
    if (k === months || principal > balance) principal = balance
    balance -= principal
    rows.push({
      n: k,
      dueDate: dueDate(startDate, k, paymentDay),
      payment: principal + interest,
      interest,
      principal,
      balance,
    })
  }
  return rows
}

/**
 * Split suggested for the next payment of `totalMinor`: interest on the outstanding balance,
 * the rest (minus fees) to principal, never more than what is owed.
 */
export function suggestSplit(
  totalMinor: number,
  outstandingMinor: number,
  annualRateBps: number,
  feesMinor = 0,
): { interest: number; principal: number } {
  const interest = Math.min(
    monthlyInterest(outstandingMinor, annualRateBps),
    Math.max(totalMinor - feesMinor, 0),
  )
  const principal = Math.min(Math.max(totalMinor - feesMinor - interest, 0), outstandingMinor)
  return { interest, principal }
}
