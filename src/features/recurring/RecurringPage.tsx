import { ChevronRight, Plus, Repeat } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'

import { PageHeader } from '@/app/pages/PageHeader'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAccounts } from '@/features/accounts/api'
import { useCategories } from '@/features/categories/api'
import { CategoryIcon } from '@/features/categories/CategoryIcon'
import { LIST_GRID, LIST_ITEM } from '@/lib/layout'
import { formatMoney, type Currency } from '@/lib/money'
import { cn } from '@/lib/utils'
import { formatDay, FREQ_LABEL, nextDate, useRecurring, type Recurring } from './api'

function statusText(r: Recurring): string {
  if (!r.active) return r.end_date && nextDate(r) > r.end_date ? 'Terminado' : 'En pausa'
  return `Próximo: ${formatDay(nextDate(r))}`
}

export function RecurringPage() {
  const recurring = useRecurring()
  const categories = useCategories()
  const accounts = useAccounts()
  const categoryMap = useMemo(
    () => new Map((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  )
  const accountMap = useMemo(
    () => new Map((accounts.data ?? []).map((a) => [a.id, a])),
    [accounts.data],
  )

  const header = (
    <PageHeader
      title="Recurrentes"
      back="/ajustes"
      actions={
        <Button asChild>
          <Link to="/ajustes/recurrentes/nuevo">
            <Plus aria-hidden /> Nuevo
          </Link>
        </Button>
      }
    />
  )
  if (recurring.isPending)
    return (
      <>
        {header}
        <LoadingBlock />
      </>
    )
  if (recurring.isError)
    return (
      <>
        {header}
        <ErrorBlock onRetry={() => void recurring.refetch()} />
      </>
    )

  return (
    <>
      {header}
      <div className="flex flex-col gap-3">
        <p className="max-w-3xl text-sm text-muted-foreground">
          Alquiler, salario, suscripciones: se registran solos en su fecha. Los que no son
          automáticos quedan en «Por revisar» para que confirmes el monto.
        </p>
        {recurring.data.length === 0 ? (
          <EmptyBlock icon={Repeat} title="Aún no tienes movimientos recurrentes">
            <p className="text-sm text-muted-foreground">
              Ejemplo: el alquiler el 1 de cada mes o el recibo de internet.
            </p>
            <Button asChild>
              <Link to="/ajustes/recurrentes/nuevo">Crear recurrente</Link>
            </Button>
          </EmptyBlock>
        ) : (
          <Card className={LIST_GRID}>
            {recurring.data.map((r) => {
              const c = r.category_id ? categoryMap.get(r.category_id) : undefined
              const a = accountMap.get(r.account_id)
              const title = r.merchant || c?.name || (r.kind === 'income' ? 'Ingreso' : 'Gasto')
              return (
                <Link
                  key={r.id}
                  to={`/ajustes/recurrentes/${r.id}`}
                  className={cn(
                    'flex min-h-16 items-center gap-3 px-4 py-2 hover:bg-secondary',
                    LIST_ITEM,
                    !r.active && 'opacity-70',
                  )}
                >
                  <CategoryIcon icon={c?.icon} color={c?.color} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{title}</span>
                    <span className="truncate text-sm text-muted-foreground">
                      {FREQ_LABEL[r.frequency]} · {statusText(r)}
                      {a && ` · ${a.name}`}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {r.auto_confirm ? 'Automático' : 'Te pide confirmar'}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'tabular shrink-0 font-semibold',
                      r.kind === 'income' && 'text-income',
                    )}
                  >
                    {r.kind === 'income' ? '+' : '−'}
                    {formatMoney(r.amount_minor, r.currency as Currency)}
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              )
            })}
          </Card>
        )}
      </div>
    </>
  )
}
