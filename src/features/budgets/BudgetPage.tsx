import { ChartPie, ChevronLeft, ChevronRight, Copy, LoaderCircle, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'

import { PageHeader } from '@/app/pages/PageHeader'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useCategories } from '@/features/categories/api'
import { CategoryIcon } from '@/features/categories/CategoryIcon'
import { addMonths, formatMonth, monthKey, parseMonthParam } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { LIST_GRID, LIST_ITEM } from '@/lib/layout'
import { useBudgetProgress, useCopyPreviousMonth, usePreviousMonthKeys } from './api'
import { BudgetBar, BudgetStateBadge } from './BudgetBar'
import { budgetStatus, limitOf, summarizeBudgets } from './status'

const monthParam = (month: string) => month.slice(0, 7)

export function BudgetPage() {
  const [params, setParams] = useSearchParams()
  const month = parseMonthParam(params.get('mes')) ?? monthKey()
  const progress = useBudgetProgress(month)
  const categories = useCategories()
  const prevKeys = usePreviousMonthKeys(month)
  const copy = useCopyPreviousMonth(month)

  const categoryMap = useMemo(
    () => new Map((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  )
  const rows = useMemo(
    () =>
      [...(progress.data ?? [])].sort((a, b) => {
        // Most used first, so problems show up at the top.
        const ra = (a.spent_minor ?? 0) / Math.max(limitOf(a), 1)
        const rb = (b.spent_minor ?? 0) / Math.max(limitOf(b), 1)
        return rb - ra
      }),
    [progress.data],
  )
  const totals = summarizeBudgets(rows)
  const go = (n: number) => setParams({ mes: monthParam(addMonths(month, n)) }, { replace: true })
  const newLink = `/presupuesto/nuevo?mes=${monthParam(month)}`

  const current = new Set(rows.map((r) => `${r.category_id}:${r.currency}`))
  const missing = (prevKeys.data ?? []).filter((k) => !current.has(k)).length
  const copyButton = missing > 0 && (
    <Button variant="outline" onClick={() => copy.mutate()} disabled={copy.isPending}>
      {copy.isPending ? (
        <LoaderCircle className="animate-spin" aria-hidden />
      ) : (
        <Copy aria-hidden />
      )}
      {rows.length
        ? `Copiar ${missing} ${missing === 1 ? 'faltante' : 'faltantes'} del mes anterior`
        : 'Copiar del mes anterior'}
    </Button>
  )

  return (
    <>
      <PageHeader
        title="Presupuesto"
        actions={
          <Button asChild>
            <Link to={newLink}>
              <Plus aria-hidden /> Nuevo
            </Link>
          </Button>
        }
      />
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 md:max-w-md">
          <Button variant="ghost" size="icon" aria-label="Mes anterior" onClick={() => go(-1)}>
            <ChevronLeft aria-hidden />
          </Button>
          <h2 className="text-lg font-semibold" aria-live="polite">
            {formatMonth(month)}
          </h2>
          <Button variant="ghost" size="icon" aria-label="Mes siguiente" onClick={() => go(1)}>
            <ChevronRight aria-hidden />
          </Button>
        </div>

        {progress.isPending ? (
          <LoadingBlock />
        ) : progress.isError ? (
          <ErrorBlock onRetry={() => void progress.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyBlock icon={ChartPie} title="Sin presupuesto para este mes">
            <p className="text-sm text-muted-foreground">
              Define cuánto quieres gastar por categoría y te avisamos al llegar al 80 %.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {copyButton}
              <Button asChild>
                <Link to={newLink}>Crear presupuesto</Link>
              </Button>
            </div>
            {copy.isError && (
              <p role="alert" className="text-sm text-destructive">
                No se pudo copiar. Revisa tu conexión.
              </p>
            )}
          </EmptyBlock>
        ) : (
          <>
            <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {totals.map((t) => {
                const status = budgetStatus(t.spent, t.limit)
                return (
                  <Card key={t.currency} className="flex flex-col gap-3 p-5">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm text-muted-foreground">Disponible ({t.currency})</p>
                      <BudgetStateBadge status={status} />
                    </div>
                    <p
                      className={cn(
                        'tabular text-3xl font-semibold',
                        t.available < 0 && 'text-expense',
                      )}
                    >
                      {formatMoney(t.available, t.currency)}
                    </p>
                    <BudgetBar status={status} label={`Presupuesto total ${t.currency}`} />
                    <p className="tabular text-sm text-muted-foreground">
                      Gastado {formatMoney(t.spent, t.currency)} de{' '}
                      {formatMoney(t.limit, t.currency)}
                    </p>
                  </Card>
                )
              })}
            </div>

            <Card className={LIST_GRID}>
              {rows.map((r) => {
                const category = categoryMap.get(r.category_id)
                const limit = limitOf(r)
                const spent = r.spent_minor ?? 0
                const status = budgetStatus(spent, limit)
                const left = limit - spent
                return (
                  <Link
                    key={r.budget_id}
                    to={`/presupuesto/${r.budget_id}?mes=${monthParam(month)}`}
                    className={cn('flex flex-col gap-2 px-4 py-3 hover:bg-secondary', LIST_ITEM)}
                  >
                    <div className="flex items-center gap-3">
                      <CategoryIcon icon={category?.icon} color={category?.color} />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-medium">
                          {category?.name ?? 'Categoría'}
                          {r.currency !== 'CRC' && (
                            <span className="text-muted-foreground"> · {r.currency}</span>
                          )}
                        </span>
                        <BudgetStateBadge status={status} />
                      </div>
                      <div className="flex shrink-0 flex-col items-end">
                        <span className="tabular font-semibold">
                          {formatMoney(spent, r.currency)}
                        </span>
                        <span className="tabular text-sm text-muted-foreground">
                          de {formatMoney(limit, r.currency)}
                        </span>
                      </div>
                    </div>
                    <BudgetBar status={status} label={`Presupuesto de ${category?.name ?? ''}`} />
                    <p
                      className={cn(
                        'tabular text-sm',
                        left < 0 ? 'text-expense' : 'text-muted-foreground',
                      )}
                    >
                      {left < 0
                        ? `Excedido por ${formatMoney(-left, r.currency)}`
                        : `Quedan ${formatMoney(left, r.currency)}`}
                      {(r.carry_minor ?? 0) > 0 &&
                        ` · incluye ${formatMoney(r.carry_minor ?? 0, r.currency)} del mes anterior`}
                    </p>
                  </Link>
                )
              })}
            </Card>
            {copyButton && <div>{copyButton}</div>}
          </>
        )}
      </div>
    </>
  )
}
