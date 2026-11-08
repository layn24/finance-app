import { CircleCheck, OctagonAlert, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'

import { formatMoneyHeadline as money, type Currency } from '@/lib/money'
import { cn } from '@/lib/utils'
import {
  BILLETE_LABEL,
  billeteState,
  monthProgress,
  monthProgressFor,
  type BilleteState,
} from './billeteState'

const FIELD: Record<BilleteState, string> = {
  ok: 'bg-note-ok text-note-ok-foreground',
  tight: 'bg-note-tight text-note-tight-foreground',
  over: 'bg-note-over text-note-over-foreground',
}
const ICON = { ok: CircleCheck, tight: TriangleAlert, over: OctagonAlert } as const

/** The hand-painted Sarchí filete: one wavy line, the billete's only ornament. */
function Filete({ className }: { className?: string }) {
  const d = Array.from({ length: 24 }, (_, i) => `T${(i + 1) * 20} 5`).join(' ')
  return (
    <svg
      aria-hidden
      viewBox="0 0 480 10"
      preserveAspectRatio="none"
      className={cn('block h-2.5 w-full', className)}
    >
      <path d={`M0 5 Q10 0 20 5 ${d}`} fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

interface Props {
  currency: Currency
  /** Budget available this month (budget + carry). */
  limit: number
  spent: number
  /** Month shown (YYYY-MM-01); defaults to the current one. */
  month?: string
  /** E.g. "octubre", used when the month is not the current one. */
  monthName?: string
  now?: Date
}

/** The month as a banknote: what's left, on a field whose pigment says how it's going. */
export function Billete({ currency, limit, spent, month, monthName, now }: Props) {
  const { day, days, when } = month
    ? monthProgressFor(month, now)
    : { ...monthProgress(now), when: 'current' as const }
  const state = billeteState({ limit, spent, day, days })
  const Icon = ICON[state]
  const left = limit - spent
  const pct = limit > 0 ? Math.floor((spent * 100) / limit) : 0
  const todayPct = Math.round((day * 100) / days)
  return (
    <section
      aria-label={`Presupuesto del mes en ${currency}: ${BILLETE_LABEL[state]}`}
      className={cn('relative overflow-hidden rounded-[20px] p-5 sm:p-6', FIELD[state])}
    >
      <p className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1.5 text-sm font-bold">
        <Icon className="size-4" aria-hidden />
        {BILLETE_LABEL[state]}
      </p>
      <p className="text-[15px] font-bold">{left < 0 ? 'Te pasaste por' : 'Te quedan'}</p>
      <p className="numeral mt-1 text-[clamp(2.75rem,13vw,3.75rem)] leading-none font-extrabold">
        {money(Math.abs(left), currency)}
      </p>
      <p className="mt-2 font-semibold">
        de {money(limit, currency)}{' '}
        {when === 'current' || !monthName ? 'este mes' : `en ${monthName}`}
      </p>
      <Filete className={cn('my-4', state === 'tight' ? 'text-black/45' : 'text-filete')} />
      <div
        role="progressbar"
        aria-label={`Gastado del presupuesto ${currency}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(pct, 100)}
        aria-valuetext={
          when === 'current' ? `${pct} % gastado, día ${day} de ${days}` : `${pct} % gastado`
        }
        className="relative h-2.5 rounded-full bg-black/20"
      >
        <div
          className={cn(
            'h-full rounded-full',
            state === 'tight' ? 'bg-note-tight-foreground' : 'bg-white',
          )}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
        {/* Today: where spending "should" be if it kept pace with the month. */}
        {when === 'current' && (
          <span
            aria-hidden
            className={cn(
              'absolute -top-1.5 -bottom-1.5 w-0.5 rounded-full',
              state === 'tight' ? 'bg-note-tight-foreground' : 'bg-filete',
            )}
            style={{ left: `${todayPct}%` }}
          />
        )}
      </div>
      <p className="mt-2.5 flex justify-between gap-3 text-sm font-semibold">
        <span className="tabular">
          Gastado {money(spent, currency)} · {pct} %
        </span>
        <span className="tabular shrink-0">
          {when === 'current'
            ? `Día ${day} de ${days}`
            : when === 'past'
              ? 'Mes cerrado'
              : 'Aún no empieza'}
        </span>
      </p>
    </section>
  )
}

/** No budget yet in this currency: the month's balance on carreta black. */
export function BilleteSinPresupuesto({
  currency,
  income,
  expense,
}: {
  currency: Currency
  income: number
  expense: number
}) {
  const balance = income - expense
  return (
    <section
      aria-label={`Balance del mes en ${currency}`}
      className="rounded-[20px] bg-sidebar p-5 text-sidebar-foreground sm:p-6"
    >
      <p className="text-[15px] font-bold">Balance del mes</p>
      <p className="numeral mt-1 text-[clamp(2.75rem,13vw,3.75rem)] leading-none font-extrabold">
        {money(balance, currency)}
      </p>
      <Filete className="my-4 text-filete" />
      <dl className="grid grid-cols-2 gap-3 text-sm font-semibold">
        <div>
          <dt className="text-sidebar-muted">Ingresos</dt>
          <dd className="tabular text-base">{money(income, currency)}</dd>
        </div>
        <div>
          <dt className="text-sidebar-muted">Gastos</dt>
          <dd className="tabular text-base">{money(expense, currency)}</dd>
        </div>
      </dl>
      <Link
        to="/presupuesto"
        className="mt-4 inline-flex min-h-11 items-center font-bold text-filete underline underline-offset-4"
      >
        Definir presupuesto de {currency === 'CRC' ? 'colones' : 'dólares'}
      </Link>
    </section>
  )
}
