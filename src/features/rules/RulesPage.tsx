import { ChevronRight, Plus, Wand2 } from 'lucide-react'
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
import { cn } from '@/lib/utils'
import { useRules } from './api'

export function RulesPage() {
  const rules = useRules()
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
      title="Reglas de comercio"
      back="/ajustes"
      actions={
        <Button asChild>
          <Link to="/ajustes/reglas/nueva">
            <Plus aria-hidden /> Nueva
          </Link>
        </Button>
      }
    />
  )
  if (rules.isPending)
    return (
      <>
        {header}
        <LoadingBlock />
      </>
    )
  if (rules.isError)
    return (
      <>
        {header}
        <ErrorBlock onRetry={() => void rules.refetch()} />
      </>
    )

  return (
    <>
      {header}
      <div className="flex flex-col gap-3">
        <p className="max-w-3xl text-sm text-muted-foreground">
          Cuando un comprobante de Gmail trae un comercio que contiene el texto de una regla, se le
          asigna su categoría (y cuenta). Si la regla es de confianza, se confirma solo.
        </p>
        {rules.data.length === 0 ? (
          <EmptyBlock icon={Wand2} title="Aún no tienes reglas">
            <p className="text-sm text-muted-foreground">
              Ejemplo: «automercado» → Supermercado. Ahorra tiempo al revisar los importados.
            </p>
            <Button asChild>
              <Link to="/ajustes/reglas/nueva">Crear regla</Link>
            </Button>
          </EmptyBlock>
        ) : (
          <Card className={LIST_GRID}>
            {rules.data.map((r) => {
              const c = r.category_id ? categoryMap.get(r.category_id) : undefined
              const a = r.account_id ? accountMap.get(r.account_id) : undefined
              return (
                <Link
                  key={r.id}
                  to={`/ajustes/reglas/${r.id}`}
                  className={cn(
                    'flex min-h-16 items-center gap-3 px-4 py-2 hover:bg-secondary',
                    LIST_ITEM,
                  )}
                >
                  <CategoryIcon icon={c?.icon} color={c?.color} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">«{r.pattern}»</span>
                    <span className="truncate text-sm text-muted-foreground">
                      → {c?.name ?? 'Sin categoría'}
                      {a && ` · ${a.name}`}
                      {r.auto_confirm && ' · se confirma solo'}
                    </span>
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
