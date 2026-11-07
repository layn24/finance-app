import { CircleCheck, OctagonAlert, TriangleAlert } from 'lucide-react'

import { cn } from '@/lib/utils'
import { STATE_LABEL, type BudgetStatus } from './status'

const BAR: Record<BudgetStatus['state'], string> = {
  ok: 'bg-primary',
  warning: 'bg-amber-500',
  over: 'bg-expense',
}

/** Keeps "110 %" together when the badge wraps. */
const NBSP = String.fromCharCode(160)

const ICON = { ok: CircleCheck, warning: TriangleAlert, over: OctagonAlert } as const
const TEXT: Record<BudgetStatus['state'], string> = {
  ok: 'text-primary',
  warning: 'text-amber-700 dark:text-amber-400',
  over: 'text-expense',
}

/** Progress bar + state with icon and text (never color alone). */
export function BudgetBar({ status, label }: { status: BudgetStatus; label: string }) {
  const width = Math.min(status.pct, 100)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={width}
      aria-valuetext={`${status.pct} % — ${STATE_LABEL[status.state]}`}
      className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
    >
      <div
        className={cn('h-full rounded-full', BAR[status.state])}
        style={{ width: `${width}%` }}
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
