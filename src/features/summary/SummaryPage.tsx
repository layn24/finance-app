import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  LoaderCircle,
  Minus,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { PageHeader } from '@/app/pages/PageHeader'
import { ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAccounts } from '@/features/accounts/api'
import { useBudgetProgress } from '@/features/budgets/api'
import { Billete } from '@/features/budgets/Billete'
import { BudgetBar, BudgetStateBadge } from '@/features/budgets/BudgetBar'
import { CategoryStrips } from '@/features/budgets/CategoryStrips'
import { budgetStatus, limitOf, summarizeBudgets } from '@/features/budgets/status'
import { useCategories } from '@/features/categories/api'
import { CategoryIcon } from '@/features/categories/CategoryIcon'
import { TransactionRow } from '@/features/transactions/TransactionRow'
import { addMonths, formatMonth, monthKey, parseMonthParam, toLocalDateKey } from '@/lib/dates'
import { CURRENCIES, formatMoney, formatMoneyHeadline, type Currency } from '@/lib/money'
import { cn } from '@/lib/utils'
import {
  fetchMonthTransactions,
  useCategorySpend,
  useDailySummary,
  useRecentTransactions,
  useTrendData,
} from './api'
import { CategoryRanking } from './CategoryRanking'
import { buildMonthCsv } from './csv'
import {
  compareToPreviousMonth,
  monthsEndingAt,
  perDay,
  rankCategories,
  remainingDays,
  trendSeries,
} from './summary'
import { TrendChart } from './TrendChart'

const TREND_MONTHS = 6

export function SummaryPage() {
  const [params, setParams] = useSearchParams()
  const month = parseMonthParam(params.get('mes')) ?? monthKey()
  const currency: Currency = params.get('moneda') === 'USD' ? 'USD' : 'CRC'
  const today = toLocalDateKey(new Date())

  const accounts = useAccounts()
  const categories = useCategories()
  const budgets = useBudgetProgress(month)
  const categorySpend = useCategorySpend(month, currency)
  const daily = useDailySummary(month, currency)
  const trendMonths = useMemo(() => monthsEndingAt(month, TREND_MONTHS), [month])
  const trend = useTrendData(trendMonths[0] ?? month, month, currency)

  const setParam = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  const go = (n: number) => setParam('mes', addMonths(month, n).slice(0, 7))

  // Offer the currency switch only if the user has accounts in more than one currency.
  const currencies = CURRENCIES.filter((c) => (accounts.data ?? []).some((a) => a.currency === c))
  const categoryMap = useMemo(
    () => new Map((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  )

  const queries = [budgets, categorySpend, daily, trend]
  const loading = queries.some((q) => q.isPending)
  const failed = queries.find((q) => q.isError)

  return (
    <>
      <PageHeader title="Resumen" actions={<ExportButton month={month} />} />
      <div className="flex flex-col gap-4">
        {/* Filters: one row above everything they scope */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border bg-card">
            <Button variant="ghost" size="icon" aria-label="Mes anterior" onClick={() => go(-1)}>
              <ChevronLeft aria-hidden />
            </Button>
            <h2 className="min-w-40 text-center font-semibold" aria-live="polite">
              {formatMonth(month)}
            </h2>
            <Button variant="ghost" size="icon" aria-label="Mes siguiente" onClick={() => go(1)}>
              <ChevronRight aria-hidden />
            </Button>
          </div>
          {currencies.length > 1 && (
            <div
              role="radiogroup"
              aria-label="Moneda"
              className="flex gap-1 rounded-xl bg-secondary p-1"
            >
              {currencies.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={currency === c}
                  onClick={() => setParam('moneda', c === 'CRC' ? null : c)}
                  className={cn(
                    'min-h-11 min-w-16 rounded-lg px-3 text-sm font-medium',
                    currency === c ? 'bg-card shadow-sm' : 'text-muted-foreground',
                  )}
                >
                  {c === 'CRC' ? '₡ CRC' : '$ USD'}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <LoadingBlock />
        ) : failed ? (
          <ErrorBlock onRetry={() => queries.forEach((q) => void q.refetch())} />
        ) : (
          <>
            <KpiRow
              month={month}
              today={today}
              currency={currency}
              budgetRows={(budgets.data ?? []).filter((b) => b.currency === currency)}
              daily={daily.data ?? []}
            />

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle>Últimos {TREND_MONTHS} meses</CardTitle>
                </CardHeader>
                <CardContent>
                  <TrendChart
                    currency={currency}
                    data={trendSeries(
                      trendMonths,
                      trend.data?.monthly ?? [],
                      trend.data?.budgets ?? [],
                    )}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle>¿En qué gastas más?</CardTitle>
                </CardHeader>
                <CardContent>
                  {(categorySpend.data ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Sin gastos en {formatMonth(month).toLowerCase()}.
                    </p>
                  ) : (
                    <>
                      {/* Top 5 + "Otras" on small screens, every category on desktop */}
                      <div className="lg:hidden">
                        <CategoryRanking
                          currency={currency}
                          items={rankCategories(categorySpend.data ?? [], categoryMap, 5)}
                        />
                      </div>
                      <div className="hidden lg:block">
                        <CategoryRanking
                          currency={currency}
                          items={rankCategories(categorySpend.data ?? [], categoryMap)}
                        />
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>

            <BudgetTable
              month={month}
              currency={currency}
              rows={(budgets.data ?? []).filter((b) => b.currency === currency)}
              categoryMap={categoryMap}
            />

            <RecentTransactions month={month} currency={currency} />
          </>
        )}
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------

interface KpiProps {
  month: string
  today: string
  currency: Currency
  budgetRows: Parameters<typeof summarizeBudgets>[0]
  daily: { day: string; expense_minor: number | null }[]
}

function KpiRow({ month, today, currency, budgetRows, daily }: KpiProps) {
  const totals = summarizeBudgets(budgetRows)[0]
  const comparison = compareToPreviousMonth(daily, month, today)
  const days = remainingDays(month, today)
  const daily$ = totals ? perDay(totals.available, days) : null
  const money = (n: number) => formatMoney(n, currency)
  const monthName = formatMonth(month).split(' ')[0]?.toLowerCase()
  const prevName = formatMonth(addMonths(month, -1)).split(' ')[0]?.toLowerCase()

  return (
    <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-4">
      {totals ? (
        <Billete
          currency={currency}
          limit={totals.limit}
          spent={totals.spent}
          month={month}
          monthName={monthName}
        />
      ) : (
        <Card className="flex flex-col gap-1 p-5">
          <p className="font-semibold">Sin presupuesto en {currency} este mes</p>
          <Link
            to={`/presupuesto?mes=${month.slice(0, 7)}`}
            className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline"
          >
            Crear presupuesto
          </Link>
        </Card>
      )}
      {/* The billete's companions: pace for the rest of the month and the month-on-month
          comparison, in one quiet card instead of a row of same-size stat tiles. */}
      <Card className="flex flex-col divide-y p-0">
        {totals && (
          <div className="flex flex-col gap-1 p-5">
            <p className="text-sm text-muted-foreground">Para el resto del mes</p>
            {totals.available < 0 ? (
              <p className="font-semibold text-primary-ink">Te pasaste del presupuesto</p>
            ) : daily$ !== null ? (
              <>
                <p className="numeral text-2xl font-extrabold">
                  ≈ {formatMoneyHeadline(daily$, currency)}{' '}
                  <span className="text-base font-semibold">por día</span>
                </p>
                <p className="text-sm text-muted-foreground">
                  {days} {days === 1 ? 'día' : 'días'} por delante
                </p>
              </>
            ) : (
              <p className="font-semibold">{days === 0 ? 'Mes cerrado' : 'Nada disponible'}</p>
            )}
          </div>
        )}
        <div className="flex flex-col gap-1 p-5">
          <p className="text-sm text-muted-foreground">Gasto del mes</p>
          <p className="numeral text-2xl font-extrabold whitespace-nowrap">
            {money(comparison.current)}
          </p>
          <SpendDelta comparison={comparison} money={money} prevName={prevName ?? ''} />
        </div>
      </Card>
    </div>
  )
}

/** Up = more spending = worse: arrow + words + color, never color alone. */
function SpendDelta({
  comparison,
  money,
  prevName,
}: {
  comparison: ReturnType<typeof compareToPreviousMonth>
  money: (n: number) => string
  prevName: string
}) {
  const { diff, pct, previousDay, previous } = comparison
  const when = `al ${previousDay} de ${prevName}`
  if (previous === 0)
    return <p className="text-sm text-muted-foreground">Sin gastos {when} para comparar</p>
  if (diff === 0)
    return (
      <p className="flex items-center gap-1 text-sm text-muted-foreground">
        <Minus className="size-4" aria-hidden /> Igual que {when}
      </p>
    )
  const up = diff > 0
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <p className={cn('flex items-start gap-1 text-sm', up ? 'text-expense' : 'text-income')}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        {money(Math.abs(diff))}
        {pct !== null && ` (${Math.abs(pct)} %)`} {up ? 'más' : 'menos'} que {when}
      </span>
    </p>
  )
}

// ---------------------------------------------------------------------------

function BudgetTable({
  month,
  currency,
  rows,
  categoryMap,
}: {
  month: string
  currency: Currency
  rows: (Parameters<typeof summarizeBudgets>[0][number] & {
    category_id: string
    budget_id: string
  })[]
  categoryMap: Map<string, { name: string; icon: string | null; color: string | null }>
}) {
  const money = (n: number) => formatMoney(n, currency)
  const sorted = [...rows].sort(
    (a, b) =>
      (b.spent_minor ?? 0) / Math.max(limitOf(b), 1) -
      (a.spent_minor ?? 0) / Math.max(limitOf(a), 1),
  )
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between pb-2">
        <CardTitle>Presupuesto por categoría</CardTitle>
        <Button asChild variant="link" className="px-0">
          <Link to={`/presupuesto?mes=${month.slice(0, 7)}`}>Ver presupuesto</Link>
        </Button>
      </CardHeader>
      <CardContent>
        {sorted.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Este mes no tiene presupuesto en {currency}.
          </p>
        ) : (
          <>
            {/* Phone: banknote strips (a 5-column table does not fit 390 px). */}
            <div className="sm:hidden">
              <CategoryStrips
                rows={rows}
                currency={currency}
                categories={categoryMap}
                max={rows.length}
              />
            </div>
            <div className="-mx-5 hidden overflow-x-auto px-5 sm:block">
              <table className="tabular w-full min-w-[36rem] text-sm">
                <caption className="sr-only">
                  Presupuesto, gasto, disponible y estado por categoría
                </caption>
                <thead className="text-left text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Categoría
                    </th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">
                      Presupuesto
                    </th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">
                      Gastado
                    </th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">
                      Disponible
                    </th>
                    <th scope="col" className="w-40 py-2 font-medium">
                      Estado
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((r) => {
                    const c = categoryMap.get(r.category_id)
                    const limit = limitOf(r)
                    const spent = r.spent_minor ?? 0
                    const status = budgetStatus(spent, limit)
                    return (
                      <tr key={r.budget_id} className="border-t">
                        <th scope="row" className="py-2 pr-3 text-left font-normal">
                          <span className="flex items-center gap-2">
                            <CategoryIcon
                              icon={c?.icon}
                              color={c?.color}
                              className="size-7 rounded-lg"
                            />
                            <span className="truncate font-medium">{c?.name ?? 'Categoría'}</span>
                          </span>
                        </th>
                        <td className="py-2 pr-3 text-right">{money(limit)}</td>
                        <td className="py-2 pr-3 text-right">{money(spent)}</td>
                        <td
                          className={cn(
                            'py-2 pr-3 text-right',
                            limit - spent < 0 && 'text-expense',
                          )}
                        >
                          {money(limit - spent)}
                        </td>
                        <td className="py-2">
                          <div className="flex flex-col gap-1">
                            <BudgetStateBadge status={status} />
                            <BudgetBar
                              status={status}
                              label={`Presupuesto de ${c?.name ?? ''}`}
                              color={c?.color}
                            />
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------

function RecentTransactions({ month, currency }: { month: string; currency: Currency }) {
  // Scoped by the same month + currency filters as everything else on the page.
  const recent = useRecentTransactions(month, currency)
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
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between pb-2">
        <CardTitle>Últimos movimientos ({currency})</CardTitle>
        <Button asChild variant="link" className="px-0">
          <Link to="/movimientos">Ver todos</Link>
        </Button>
      </CardHeader>
      {recent.isPending ? (
        <LoadingBlock />
      ) : (recent.data ?? []).length === 0 ? (
        <CardContent>
          <p className="text-sm text-muted-foreground">Sin movimientos en {currency} este mes.</p>
        </CardContent>
      ) : (
        <div className="divide-y border-t">
          {(recent.data ?? []).map((tx) => (
            <TransactionRow key={tx.id} tx={tx} accounts={accountMap} categories={categoryMap} />
          ))}
        </div>
      )}
    </Card>
  )
}

// ---------------------------------------------------------------------------

function ExportButton({ month }: { month: string }) {
  const accounts = useAccounts()
  const categories = useCategories()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  return (
    <div className="flex flex-col items-end">
      <Button
        variant="outline"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          setError(false)
          try {
            const rows = await fetchMonthTransactions(month)
            const csv = buildMonthCsv(rows, accounts.data ?? [], categories.data ?? [])
            const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
            const a = document.createElement('a')
            a.href = url
            a.download = `movimientos-${month.slice(0, 7)}.csv`
            a.click()
            URL.revokeObjectURL(url)
          } catch {
            setError(true)
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : <Download aria-hidden />}
        CSV
      </Button>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          No se pudo exportar.
        </p>
      )}
    </div>
  )
}
