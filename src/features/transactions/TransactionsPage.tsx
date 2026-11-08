import { LoaderCircle, Plus, Receipt, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { PageHeader } from '@/app/pages/PageHeader'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { useAccounts } from '@/features/accounts/api'
import { useCategories } from '@/features/categories/api'
import { QueuedSection } from '@/features/offline/QueuedSection'
import { formatDayHeading, toLocalDateKey } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { sanitizeSearch, useTransactions, type TxFilters, type TxKind, type TxRow } from './api'
import { TransactionRow } from './TransactionRow'

const KIND_FILTERS: { value: TxKind | ''; label: string; param: string }[] = [
  { value: '', label: 'Todos', param: '' },
  { value: 'expense', label: 'Gastos', param: 'gasto' },
  { value: 'income', label: 'Ingresos', param: 'ingreso' },
  { value: 'transfer', label: 'Transferencias', param: 'transferencia' },
]

function groupByDay(rows: TxRow[]): [string, TxRow[]][] {
  const groups = new Map<string, TxRow[]>()
  for (const r of rows) {
    const key = toLocalDateKey(r.occurred_at)
    const list = groups.get(key)
    if (list) list.push(r)
    else groups.set(key, [r])
  }
  return [...groups]
}

export function TransactionsPage() {
  const [params, setParams] = useSearchParams()
  const filters: TxFilters = {
    q: params.get('q') ?? '',
    accountId: params.get('cuenta') ?? '',
    categoryId: params.get('categoria') ?? '',
    kind: KIND_FILTERS.find((k) => k.param && k.param === params.get('tipo'))?.value ?? '',
  }
  const [search, setSearch] = useState(filters.q)

  const setParam = (key: string, value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )

  // Debounce typing into the URL (which drives the query).
  useEffect(() => {
    const t = setTimeout(() => {
      if (search !== (params.get('q') ?? '')) setParam('q', search)
    }, 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to typing
  }, [search])

  const accounts = useAccounts()
  const categories = useCategories()
  const accountMap = useMemo(
    () => new Map((accounts.data ?? []).map((a) => [a.id, a])),
    [accounts.data],
  )
  const categoryMap = useMemo(
    () => new Map((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  )
  const term = sanitizeSearch(filters.q).toLocaleLowerCase('es-CR')
  const categoryMatches = useMemo(
    () =>
      term.length >= 2
        ? (categories.data ?? [])
            .filter((c) => c.name.toLocaleLowerCase('es-CR').includes(term))
            .map((c) => c.id)
        : [],
    [term, categories.data],
  )

  const list = useTransactions(filters, categoryMatches)
  const rows = list.data?.pages.flat() ?? []
  const hasFilters = Boolean(filters.q || filters.accountId || filters.categoryId || filters.kind)

  return (
    <>
      <PageHeader
        title="Movimientos"
        actions={
          <Button asChild className="hidden lg:inline-flex">
            <Link to="/nuevo">
              <Plus aria-hidden /> Nuevo
            </Link>
          </Button>
        }
      />
      <div className="flex max-w-3xl flex-col gap-3">
        <QueuedSection />
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            aria-label="Buscar movimientos"
            placeholder="Buscar comercio, nota o categoría"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        <div
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]"
          role="group"
          aria-label="Tipo"
        >
          {KIND_FILTERS.map((k) => (
            <button
              key={k.label}
              type="button"
              aria-pressed={filters.kind === k.value}
              onClick={() => setParam('tipo', k.param)}
              className={cn(
                'min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium',
                filters.kind === k.value
                  ? 'border-primary bg-accent text-accent-foreground'
                  : 'bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              {k.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Select
            aria-label="Filtrar por cuenta"
            value={filters.accountId}
            onChange={(e) => setParam('cuenta', e.target.value)}
          >
            <option value="">Cuentas</option>
            {(accounts.data ?? []).map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filtrar por categoría"
            value={filters.categoryId}
            onChange={(e) => setParam('categoria', e.target.value)}
          >
            <option value="">Categorías</option>
            {(categories.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>

        {hasFilters && (
          <Button
            variant="ghost"
            className="self-start"
            onClick={() => {
              setSearch('')
              setParams({}, { replace: true })
            }}
          >
            <X aria-hidden /> Limpiar filtros
          </Button>
        )}

        {list.isPending ? (
          <LoadingBlock />
        ) : list.isError ? (
          <ErrorBlock onRetry={() => void list.refetch()} />
        ) : rows.length === 0 ? (
          hasFilters ? (
            <EmptyBlock icon={Search} title="Sin resultados">
              <p className="text-sm text-muted-foreground">Prueba con otros filtros.</p>
            </EmptyBlock>
          ) : (
            <EmptyBlock icon={Receipt} title="Aún no hay movimientos">
              <Button asChild>
                <Link to="/nuevo">Registrar el primero</Link>
              </Button>
            </EmptyBlock>
          )
        ) : (
          <>
            {groupByDay(rows).map(([day, items]) => (
              <section key={day} aria-labelledby={`day-${day}`} className="flex flex-col gap-2">
                <h2 id={`day-${day}`} className="px-1 text-sm font-medium text-muted-foreground">
                  {formatDayHeading(day)}
                </h2>
                <Card className="divide-y overflow-hidden">
                  {items.map((tx) => (
                    <TransactionRow
                      key={tx.id}
                      tx={tx}
                      accounts={accountMap}
                      categories={categoryMap}
                    />
                  ))}
                </Card>
              </section>
            ))}
            {list.hasNextPage && (
              <Button
                variant="outline"
                onClick={() => void list.fetchNextPage()}
                disabled={list.isFetchingNextPage}
              >
                {list.isFetchingNextPage && <LoaderCircle className="animate-spin" aria-hidden />}
                Cargar más
              </Button>
            )}
          </>
        )}
      </div>
    </>
  )
}
