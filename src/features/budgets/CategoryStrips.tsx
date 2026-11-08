import { OctagonAlert } from 'lucide-react'
import { Link } from 'react-router'

import { useGrowFrom } from '@/hooks/useChangeFrom'

import { formatMoneyHeadline as money, type Currency } from '@/lib/money'
import { cn } from '@/lib/utils'
import { limitOf, type BudgetRowLike } from './status'

interface Row extends BudgetRowLike {
  category_id: string
}

interface Category {
  name: string
  color: string | null
}

/** Budgets as banknote strips: each category in its own color, overspent ones first. */
export function CategoryStrips({
  rows,
  currency,
  categories,
  max = 5,
  memoryKey,
}: {
  rows: Row[]
  currency: Currency
  categories: Map<string, Category>
  max?: number
  /** When set (Inicio), bars grow from the width seen last time after a new movement. */
  memoryKey?: string
}) {
  const items = rows
    .filter((r) => r.currency === currency)
    .map((r) => {
      const limit = limitOf(r)
      const spent = r.spent_minor ?? 0
      return { r, limit, spent, left: limit - spent, cat: categories.get(r.category_id) }
    })
    // Overspent first (most over on top), then the ones closest to running out.
    .sort((a, b) => a.left - b.left || b.spent - a.spent)
  if (items.length === 0) return null
  return (
    <ul className="stagger flex flex-col gap-2">
      {items.slice(0, max).map(({ r, limit, spent, left, cat }) => {
        const over = left < 0
        const pct = limit > 0 ? Math.min(100, Math.round((spent * 100) / limit)) : 100
        const color = cat?.color ?? 'var(--muted-foreground)'
        const name = cat?.name ?? 'Sin categoría'
        return (
          <li key={r.category_id}>
            <Link
              to={`/movimientos?categoria=${r.category_id}`}
              className="flex min-h-16 flex-col justify-center gap-2 rounded-2xl bg-card px-4 py-3 transition-[background-color,transform] duration-150 hover:bg-secondary motion-safe:active:scale-[0.985]"
            >
              {/* Narrow screens: the amount wraps under the name instead of truncating it. */}
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span
                  aria-hidden
                  className="size-3.5 shrink-0 rounded-[5px]"
                  style={{ backgroundColor: color }}
                />
                <span className="min-w-[6.5rem] flex-1 truncate font-semibold">{name}</span>
                <span
                  className={cn(
                    'tabular ml-auto inline-flex shrink-0 items-center gap-1 font-bold',
                    over && 'text-primary-ink',
                  )}
                >
                  {over && <OctagonAlert className="size-4" aria-hidden />}
                  {over ? (
                    `Te pasaste ${money(-left, currency)}`
                  ) : (
                    <>
                      <span className="sr-only">Quedan </span>
                      {money(left, currency)}
                    </>
                  )}
                </span>
              </span>
              <span
                role="progressbar"
                aria-label={`Gastado en ${name}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                aria-valuetext={
                  over
                    ? `Te pasaste por ${money(-left, currency)}`
                    : `Quedan ${money(left, currency)}`
                }
                className="block h-1.5 overflow-hidden rounded-full bg-secondary"
              >
                <StripFill
                  memory={memoryKey ? `strip:${memoryKey}:${currency}:${r.category_id}` : null}
                  pct={pct}
                  color={over ? undefined : color}
                  className={cn(over && 'bg-primary')}
                />
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function StripFill({
  memory,
  pct,
  color,
  className,
}: {
  memory: string | null
  pct: number
  color: string | undefined
  className?: string
}) {
  const width = useGrowFrom(memory, pct)
  return (
    <span
      className={cn(
        'block h-full rounded-full motion-safe:transition-[width] motion-safe:duration-700 motion-safe:ease-out',
        className,
      )}
      style={{ width: `${width}%`, backgroundColor: color }}
    />
  )
}
