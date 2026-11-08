import { CircleCheck, OctagonAlert, TriangleAlert } from 'lucide-react'
import { useId } from 'react'

import { useCountFrom, useGrowFrom } from '@/hooks/useChangeFrom'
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
import { FILETE_DOTS, FILETE_PATH, FILETE_WIDTH } from './filete'

const FIELD: Record<BilleteState, string> = {
  ok: 'bg-note-ok text-note-ok-foreground',
  tight: 'bg-note-tight text-note-tight-foreground',
  over: 'bg-note-over text-note-over-foreground',
}
const ICON = { ok: CircleCheck, tight: TriangleAlert, over: OctagonAlert } as const

/**
 * The hand-painted Sarchí filete, the billete's only ornament: an uneven thick-thin brush wave
 * with painted dots (see filete.ts), tiled (never stretched) between two curl terminals.
 */
function Filete({ className }: { className?: string }) {
  // useId() may contain characters that break url(#…); keep it alphanumeric.
  const id = `filete-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <span aria-hidden className={cn('flex h-3 items-center', className)}>
      <svg viewBox="0 0 16 12" className="h-3 w-4 shrink-0">
        <path
          d="M16 7 C10 7.4 5.4 8.2 4.2 5.4 C3.3 3 5.8 1.6 7.4 3 C8.6 4.1 7.4 6 6 5.3"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <svg className="h-3 min-w-0 flex-1">
        <defs>
          <pattern id={id} width={FILETE_WIDTH} height="12" patternUnits="userSpaceOnUse">
            <path fill="currentColor" d={FILETE_PATH} />
            {FILETE_DOTS.map((d) => (
              <circle key={d.cx} {...d} fill="currentColor" />
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="12" fill={`url(#${id})`} />
      </svg>
      <svg viewBox="0 0 16 12" className="h-3 w-4 shrink-0 -scale-x-100">
        <path
          d="M16 7 C10 7.4 5.4 8.2 4.2 5.4 C3.3 3 5.8 1.6 7.4 3 C8.6 4.1 7.4 6 6 5.3"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  )
}

/** Banknote convention: the currency sign set smaller and raised before the figure. */
function Denomination({ text }: { text: string }) {
  const m = /^(−?)(₡|USD|US\$|\$)\s?(.*)$/u.exec(text)
  if (!m) return <>{text}</>
  const [, sign, symbol, figure] = m
  return (
    <>
      {sign}
      <span className="mr-1 align-[0.24em] text-[0.74em] font-medium">{symbol}</span>
      {figure}
    </>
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
  // Signature move: after a new movement, the figure counts from what you saw last time.
  const shownLeft = useCountFrom(`note:${currency}:${month ?? 'current'}`, left)
  const pct = limit > 0 ? Math.floor((spent * 100) / limit) : 0
  const todayPct = Math.round((day * 100) / days)
  const barWidth = useGrowFrom(`notebar:${currency}:${month ?? 'current'}`, Math.min(pct, 100))
  return (
    <section
      aria-label={`Presupuesto del mes en ${currency}: ${BILLETE_LABEL[state]}`}
      className={cn(
        'relative overflow-hidden rounded-[20px] p-5 transition-colors duration-500 sm:p-6',
        FIELD[state],
      )}
    >
      <p className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1.5 text-sm font-bold">
        <Icon className="size-4" aria-hidden />
        {BILLETE_LABEL[state]}
      </p>
      <p className="text-[15px] font-bold">{left < 0 ? 'Te pasaste por' : 'Te quedan'}</p>
      <p className="numeral mt-1 text-[clamp(2.75rem,13vw,3.75rem)] leading-none font-extrabold">
        <Denomination text={money(Math.abs(shownLeft), currency)} />
      </p>
      <p className="mt-2 font-semibold">
        de {money(limit, currency)}{' '}
        {when === 'current' || !monthName ? 'este mes' : `en ${monthName}`}
      </p>
      <Filete
        className={cn('my-4', state === 'tight' ? 'text-note-tight-foreground' : 'text-filete')}
      />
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
            'h-full rounded-full motion-safe:transition-[width] motion-safe:duration-700 motion-safe:ease-out',
            state === 'tight' ? 'bg-note-tight-foreground' : 'bg-white',
          )}
          style={{ width: `${barWidth}%` }}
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
        <Denomination text={money(balance, currency)} />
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
