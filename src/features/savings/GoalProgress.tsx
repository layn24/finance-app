import { CalendarClock, CircleCheck, Info, TrendingUp } from 'lucide-react'

import { formatMoney, type Currency } from '@/lib/money'
import { useGrowFrom } from '@/hooks/useChangeFrom'
import { cn } from '@/lib/utils'
import type { GoalPlan } from './plan'

export function GoalBar({ plan, label }: { plan: GoalPlan; label: string }) {
  const width = Math.min(plan.pct, 100)
  const shown = useGrowFrom(null, width)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={width}
      aria-valuetext={`${plan.pct} %`}
      className="h-3 w-full overflow-hidden rounded-full bg-secondary"
    >
      <div
        className={cn(
          'h-full rounded-full motion-safe:transition-[width] motion-safe:duration-700 motion-safe:ease-out',
          plan.state === 'done' ? 'bg-income' : 'bg-note-ok',
        )}
        style={{ width: `${shown}%` }}
      />
    </div>
  )
}

/** One line telling what to do next (icon + text, never color alone). */
export function GoalPlanLine({ plan, currency }: { plan: GoalPlan; currency: Currency }) {
  const base = 'flex items-start gap-1.5 text-sm'
  switch (plan.state) {
    case 'done':
      return (
        <p className={cn(base, 'font-medium text-income')}>
          <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          ¡Meta cumplida!
        </p>
      )
    case 'on-plan':
      return (
        <p className={cn(base, 'text-foreground')}>
          <TrendingUp className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span>
            Aporta <strong className="tabular">{formatMoney(plan.monthly, currency)}</strong>{' '}
            {plan.months === 1 ? 'este mes' : `al mes durante ${plan.months} meses`}
          </span>
        </p>
      )
    case 'no-date':
      return (
        <p className={cn(base, 'text-muted-foreground')}>
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Faltan <span className="tabular">{formatMoney(plan.remaining, currency)}</span>. Agrega
            una fecha para calcular el aporte mensual.
          </span>
        </p>
      )
    case 'overdue':
      return (
        <p className={cn(base, 'text-amber-700 dark:text-amber-400')}>
          <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            La fecha ya pasó y faltan{' '}
            <span className="tabular">{formatMoney(plan.remaining, currency)}</span>.
          </span>
        </p>
      )
  }
}
