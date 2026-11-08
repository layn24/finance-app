import { CircleCheck, OctagonAlert, TriangleAlert } from 'lucide-react'

import { useGrowFrom } from '@/hooks/useChangeFrom'
import { cn } from '@/lib/utils'
import { STATE_LABEL, type BudgetStatus } from './status'

/* Same pigments as the billete: green = on track, naranja = close, rojo carreta = over. */
const BAR: Record<BudgetStatus['state'], string> = {
  ok: 'bg-income',
  warning: 'bg-note-tight',
  over: 'bg-primary',
}

/** Keeps "110 %" together when the badge wraps. */
const NBSP = String.fromCharCode(160)

const ICON = { ok: CircleCheck, warning: TriangleAlert, over: OctagonAlert } as const
const TEXT: Record<BudgetStatus['state'], string> = {
  ok: 'text-income',
  warning: 'text-expense',
  over: 'text-primary-ink',
}

/**
 * Progress bar + state with icon and text (never color alone). With `color` (the category's
 * own), the bar is painted in it unless the budget is over, which stays rojo carreta.
 */
export function BudgetBar({
  status,
  label,
  color,
}: {
  status: BudgetStatus
  label: string
  color?: string | null
}) {
  const own = color && status.state !== 'over' ? color : undefined
  const shown = useGrowFrom(null, Math.min(status.pct, 100))
  const width = Math.min(status.pct, 100)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={width}
      aria-valuetext={`${status.pct} % — ${STATE_LABEL[status.state]}`}
      className="h-3 w-full overflow-hidden rounded-full bg-secondary"
    >
      <div
        className={cn(
          'h-full rounded-full motion-safe:transition-[width] motion-safe:duration-700 motion-safe:ease-out',
          !own && BAR[status.state],
        )}
        style={{ width: `${shown}%`, backgroundColor: own }}
      />
    </div>
  )
}

export function BudgetStateBadge({ status }: { status: BudgetStatus }) {
  const Icon = ICON[status.state]
  return (
    <span className={cn('inline-flex items-center gap-1 text-sm font-medium', TEXT[status.state])}>
      <Icon className="size-4" aria-hidden />
      {STATE_LABEL[status.state]} · {status.pct}
      {NBSP}%
    </span>
  )
}
