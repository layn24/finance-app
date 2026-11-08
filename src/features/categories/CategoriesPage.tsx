import { ChevronRight, LoaderCircle, Plus, Shapes, Sparkles } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'

import { PageHeader } from '@/app/pages/PageHeader'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { LIST_GRID, LIST_ITEM, TABS_WIDTH } from '@/lib/layout'
import { useCategories, useSeedCategories, type Category, type CategoryKind } from './api'
import { CategoryIcon } from './CategoryIcon'

const TABS: { value: CategoryKind; label: string; param: string }[] = [
  { value: 'expense', label: 'Gastos', param: 'gasto' },
  { value: 'income', label: 'Ingresos', param: 'ingreso' },
]

export function CategoriesPage() {
  const [params, setParams] = useSearchParams()
  const kind: CategoryKind = params.get('tipo') === 'ingreso' ? 'income' : 'expense'
  const categories = useCategories()
  const seed = useSeedCategories()

  const header = (
    <PageHeader
      title="Categorías"
      back="/ajustes"
      actions={
        <Button asChild>
          <Link to={`/ajustes/categorias/nueva?tipo=${kind === 'income' ? 'ingreso' : 'gasto'}`}>
            <Plus aria-hidden /> Nueva
          </Link>
        </Button>
      }
    />
  )

  if (categories.isPending)
    return (
      <>
        {header}
        <LoadingBlock />
      </>
    )
  if (categories.isError)
    return (
      <>
        {header}
        <ErrorBlock onRetry={() => void categories.refetch()} />
      </>
    )

  if (categories.data.length === 0) {
    return (
      <>
        {header}
        <div className="max-w-2xl">
          <EmptyBlock icon={Shapes} title="Aún no tienes categorías">
            <p className="text-sm text-muted-foreground">
              Empieza con las sugeridas (Supermercado, Restaurantes, Salario…) y ajústalas cuando
              quieras.
            </p>
            <Button onClick={() => seed.mutate()} disabled={seed.isPending}>
              {seed.isPending ? (
                <LoaderCircle className="animate-spin" aria-hidden />
              ) : (
                <Sparkles aria-hidden />
              )}
              Crear categorías sugeridas
            </Button>
            {seed.isError && (
              <p role="alert" className="text-sm text-destructive">
                No se pudieron crear. Revisa tu conexión.
              </p>
            )}
          </EmptyBlock>
        </div>
      </>
    )
  }

  const ofKind = categories.data.filter((c) => c.kind === kind)
  const active = ofKind.filter((c) => !c.archived)
  const archived = ofKind.filter((c) => c.archived)

  return (
    <>
      {header}
      <div className="flex flex-col gap-4">
        <div
          role="tablist"
          aria-label="Tipo de categoría"
          className={cn('grid grid-cols-2 gap-2', TABS_WIDTH)}
        >
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={kind === t.value}
              onClick={() =>
                setParams({ tipo: t.param }, { replace: true, preventScrollReset: true })
              }
              className={cn(
                'min-h-11 rounded-xl border text-sm font-medium',
                kind === t.value
                  ? 'border-primary bg-accent text-accent-foreground'
                  : 'bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <CategoryList categories={active} />
        {archived.length > 0 && (
          <section aria-labelledby="archived-categories" className="flex flex-col gap-2">
            <h2 id="archived-categories" className="px-1 text-sm font-medium text-muted-foreground">
              Archivadas
            </h2>
            <CategoryList categories={archived} />
          </section>
        )}
      </div>
    </>
  )
}

function CategoryList({ categories }: { categories: Category[] }) {
  if (categories.length === 0) return null
  return (
    <Card className={LIST_GRID}>
      {categories.map((c) => (
        <Link
          key={c.id}
          to={`/ajustes/categorias/${c.id}`}
          className={cn('flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-secondary', LIST_ITEM)}
        >
          <CategoryIcon icon={c.icon} color={c.color} />
          <span className="flex-1 truncate font-medium">{c.name}</span>
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </Link>
      ))}
    </Card>
  )
}
