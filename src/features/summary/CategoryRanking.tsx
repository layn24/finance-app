import { Link } from 'react-router'

import { CategoryIcon } from '@/features/categories/CategoryIcon'
import { formatMoney, type Currency } from '@/lib/money'
import type { RankedCategory } from './summary'

/**
 * Ranked horizontal bars: largest first, value and name as text, so the list itself is the
 * table view. Each bar is painted in its category's own color (the same one it wears on Inicio
 * and in Presupuesto), so a category is recognizable across the app; length carries magnitude.
 */
export function CategoryRanking({
  items,
  currency,
}: {
  items: RankedCategory[]
  currency: Currency
}) {
  const max = Math.max(...items.map((i) => i.amount), 1)
  const total = items.reduce((s, i) => s + i.amount, 0)
  return (
    <ol className="flex flex-col gap-1">
      {items.map((item) => {
        const width = Math.max((item.amount / max) * 100, 2)
        const share = total > 0 ? Math.round((item.amount * 100) / total) : 0
        const content = (
          <>
            <CategoryIcon icon={item.icon} color={item.color} className="size-8 rounded-lg" />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate font-medium">{item.name}</span>
                <span className="tabular shrink-0">
                  {formatMoney(item.amount, currency)}
                  <span className="text-muted-foreground"> · {share} %</span>
                </span>
              </span>
              <span className="h-2 w-full rounded-full bg-secondary" aria-hidden>
                <span
                  className="block h-full rounded-r-[4px] bg-chart-spend"
                  style={{ width: `${width}%`, backgroundColor: item.color ?? undefined }}
                />
              </span>
            </span>
          </>
        )
        return (
          <li key={item.key}>
            {item.categoryId ? (
              <Link
                to={`/movimientos?categoria=${item.categoryId}`}
                className="-mx-2 flex min-h-12 items-center gap-3 rounded-xl px-2 py-1 hover:bg-secondary"
              >
                {content}
              </Link>
            ) : (
              <div className="-mx-2 flex min-h-12 items-center gap-3 px-2 py-1">{content}</div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
