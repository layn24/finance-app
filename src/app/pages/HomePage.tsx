import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Circle, CircleCheck, LayoutDashboard } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'

import { OfflineBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { accountKindMeta, useAccountBalances, useAccounts } from '@/features/accounts/api'
import { useBudgetProgress } from '@/features/budgets/api'
import { Billete, BilleteSinPresupuesto } from '@/features/budgets/Billete'
import { CategoryStrips } from '@/features/budgets/CategoryStrips'
import { summarizeBudgets } from '@/features/budgets/status'
import { useCategories, useSeedCategories } from '@/features/categories/api'
import { useSavingsGoals } from '@/features/savings/api'
import { GoalBar } from '@/features/savings/GoalProgress'
import { goalPlan } from '@/features/savings/plan'
import { useReviewCount } from '@/features/review/api'
import { useRecentTransactions } from '@/features/summary/api'
import { TransactionRow } from '@/features/transactions/TransactionRow'
import { useOnline } from '@/hooks/useOnline'
import { APP_TIME_ZONE, monthKey, toLocalDateKey } from '@/lib/dates'
import { CURRENCIES, formatMoney, type Currency } from '@/lib/money'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { PageHeader } from './PageHeader'

function useMonthSummary(month: string) {
  return useQuery({
    queryKey: ['monthly-summary', month],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_monthly_summary')
        .select('currency, income_minor, expense_minor')
        .eq('month', month)
      if (error) throw error
      return data
    },
  })
}

const monthTitleFmt = new Intl.DateTimeFormat('es-CR', { timeZone: APP_TIME_ZONE, month: 'long' })

function monthTitle(now = new Date()) {
  const m = monthTitleFmt.format(now)
  return m.charAt(0).toUpperCase() + m.slice(1)
}

export function HomePage() {
  const accounts = useAccounts()
  const categories = useCategories()
  const balances = useAccountBalances()
  const month = monthKey()
  const summary = useMonthSummary(month)
  const progress = useBudgetProgress(month)
  const online = useOnline()

  const needsAccounts = accounts.data?.length === 0
  const needsCategories = categories.data?.length === 0
  const active = (accounts.data ?? []).filter((a) => !a.archived)
  // Show the currencies the user actually has accounts in (CRC first).
  const currencies: Currency[] = CURRENCIES.filter(
    (c) => c === 'CRC' || active.some((a) => a.currency === c),
  )
  const [picked, setPicked] = useState<Currency>('CRC')
  const currency = currencies.includes(picked) ? picked : 'CRC'

  const categoryMap = useMemo(
    () => new Map((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  )
  const totals = progress.data
    ? summarizeBudgets(progress.data).find((t) => t.currency === currency)
    : undefined
  const row = summary.data?.find((r) => r.currency === currency)

  return (
    <>
      <PageHeader
        title={monthTitle()}
        srPrefix="Inicio"
        actions={
          <>
            {currencies.length > 1 && (
              <CurrencyToggle value={currency} options={currencies} onChange={setPicked} />
            )}
            <Button asChild variant="outline" className="hidden lg:inline-flex">
              <Link to="/resumen">
                <LayoutDashboard aria-hidden /> Ver resumen
              </Link>
            </Button>
          </>
        }
      />
      {/* Phone: one column. Desktop: the billete + budgets on the left, the rest on the right. */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-3">
          {(needsAccounts || needsCategories) && (
            <SetupCard needsAccounts={needsAccounts} needsCategories={needsCategories} />
          )}

          {!online && !summary.data && <OfflineBlock />}

          {progress.data &&
            summary.data &&
            (totals ? (
              <Billete currency={currency} limit={totals.limit} spent={totals.spent} />
            ) : (
              <BilleteSinPresupuesto
                currency={currency}
                income={Number(row?.income_minor ?? 0)}
                expense={Number(row?.expense_minor ?? 0)}
              />
            ))}

          <ReviewBand />

          {progress.data && totals && (
            <section aria-labelledby="home-budgets" className="mt-2 flex flex-col gap-2">
              <div className="flex min-h-11 items-end justify-between gap-2 px-1">
                <h2 id="home-budgets" className="text-lg font-bold">
                  Presupuestos
                </h2>
                {/* Column label for the strip amounts (what's left, not what was spent). */}
                <span aria-hidden className="pb-0.5 text-sm font-semibold text-muted-foreground">
                  Quedan
                </span>
              </div>
              <CategoryStrips
                rows={progress.data}
                currency={currency}
                categories={categoryMap}
                memoryKey="home"
              />
              <Button asChild variant="link" className="self-start px-1">
                <Link to="/presupuesto">Ver todos los presupuestos</Link>
              </Button>
            </section>
          )}
        </div>

        <div className="stagger flex flex-col gap-4">
          <RecentCard month={month} />
          <SavingsSummaryCard />
          {active.length > 0 && (
            <Card>
              <CardHeader className="flex-row items-center justify-between pb-2">
                <CardTitle>Cuentas</CardTitle>
                <Button asChild variant="link" className="px-0">
                  <Link to="/ajustes/cuentas">Ver todas</Link>
                </Button>
              </CardHeader>
              <div className="divide-y border-t">
                {active.map((a) => {
                  const Icon = accountKindMeta(a.kind).icon
                  const balance = balances.data?.get(a.id)
                  return (
                    <Link
                      key={a.id}
                      to={`/movimientos?cuenta=${a.id}`}
                      className="flex min-h-14 items-center gap-3 px-5 py-2 hover:bg-secondary"
                    >
                      <Icon className="size-5 text-muted-foreground" aria-hidden />
                      <span className="flex-1 truncate">{a.name}</span>
                      {balance !== undefined && (
                        <span className={cn('tabular font-medium', balance < 0 && 'text-expense')}>
                          {formatMoney(balance, a.currency)}
                        </span>
                      )}
                      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                    </Link>
                  )
                })}
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}

/** ₡ / $ segmented control: switches the billete and the budget strips. */
function CurrencyToggle({
  value,
  options,
  onChange,
}: {
  value: Currency
  options: Currency[]
  onChange: (c: Currency) => void
}) {
  return (
    <div role="group" aria-label="Moneda" className="flex rounded-full bg-secondary p-1">
      {options.map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={c === value}
          aria-label={c === 'CRC' ? 'Colones' : 'Dólares'}
          onClick={() => onChange(c)}
          className={cn(
            'min-h-11 min-w-12 rounded-full px-3 text-base font-bold transition-colors',
            c === value
              ? 'bg-foreground text-background'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {c === 'CRC' ? '₡' : '$'}
        </button>
      ))}
    </div>
  )
}

function Step({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <li className="flex min-h-11 items-center gap-3">
      {done ? (
        <CircleCheck className="size-5 shrink-0 text-income" aria-label="Hecho" />
      ) : (
        <Circle className="size-5 shrink-0 text-muted-foreground" aria-label="Pendiente" />
      )}
      <div className="flex flex-1 flex-wrap items-center justify-between gap-2">{children}</div>
    </li>
  )
}

function SetupCard({
  needsAccounts,
  needsCategories,
}: {
  needsAccounts: boolean
  needsCategories: boolean
}) {
  const seed = useSeedCategories()
  return (
    <Card className="border-primary/40">
      <CardHeader>
        <CardTitle>Configura tu app</CardTitle>
        <CardDescription>Dos pasos y ya puedes registrar movimientos.</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col gap-1">
          <Step done={!needsAccounts}>
            <span>Agrega tu primera cuenta</span>
            {needsAccounts && (
              <Button asChild size="sm">
                <Link to="/ajustes/cuentas/nueva">Agregar</Link>
              </Button>
            )}
          </Step>
          <Step done={!needsCategories}>
            <span>Crea las categorías sugeridas</span>
            {needsCategories && (
              <Button size="sm" onClick={() => seed.mutate()} disabled={seed.isPending}>
                Crear
              </Button>
            )}
          </Step>
        </ol>
      </CardContent>
    </Card>
  )
}

function SavingsSummaryCard({ className }: { className?: string }) {
  const goals = useSavingsGoals()
  if (!goals.data) return null
  const active = goals.data.filter((g) => !g.archived)
  const today = toLocalDateKey(new Date())
  return (
    <Card className={className}>
      <CardHeader className="flex-row items-center justify-between pb-2">
        <CardTitle>Ahorros</CardTitle>
        <Button asChild variant="link" className="px-0">
          <Link to={active.length ? '/ahorros' : '/ahorros/nueva'}>
            {active.length ? 'Ver metas' : 'Crear meta'}
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {active.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aún no tienes metas. Define cuánto quieres juntar y te sugerimos cuánto aportar al mes.
          </p>
        ) : (
          active.slice(0, 3).map((g) => {
            const saved = g.saved_minor ?? 0
            const plan = goalPlan(saved, g.target_minor, g.target_date, today)
            return (
              <Link
                key={g.goal_id}
                to={`/ahorros/${g.goal_id}`}
                className="-mx-2 flex flex-col gap-2 rounded-xl px-2 py-1 hover:bg-secondary"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-medium">{g.name}</span>
                  <span className="tabular shrink-0 text-sm text-muted-foreground">
                    {formatMoney(saved, g.currency)} · {plan.pct} %
                  </span>
                </div>
                <GoalBar plan={plan} label={`Avance de ${g.name}`} />
              </Link>
            )
          })
        )}
      </CardContent>
    </Card>
  )
}

function RecentCard({ month, className }: { month: string; className?: string }) {
  const recent = useRecentTransactions(month)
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
  if (!recent.data || recent.data.length === 0) return null
  return (
    <Card className={className}>
      <CardHeader className="flex-row items-center justify-between pb-2">
        <CardTitle>Últimos movimientos</CardTitle>
        <Button asChild variant="link" className="px-0">
          <Link to="/movimientos">Ver todos</Link>
        </Button>
      </CardHeader>
      <div className="divide-y border-t">
        {recent.data.map((tx) => (
          <TransactionRow key={tx.id} tx={tx} accounts={accountMap} categories={categoryMap} />
        ))}
      </div>
    </Card>
  )
}

/** Gmail imports waiting: a carreta-black band with the count in Sarchí yellow. */
function ReviewBand() {
  const count = useReviewCount()
  if (count === 0) return null
  return (
    <Link
      to="/revisar"
      className="flex min-h-14 items-center gap-3 rounded-2xl bg-sidebar px-4 py-3 text-sidebar-foreground transition-colors hover:bg-sidebar/90 dark:ring-1 dark:ring-white/10"
    >
      <span className="numeral flex size-8 shrink-0 items-center justify-center rounded-full bg-sidebar-highlight text-base font-extrabold text-sidebar-highlight-foreground">
        {count}
      </span>
      <span className="flex-1 font-semibold">
        {count === 1 ? 'Movimiento por revisar' : 'Movimientos por revisar'}
        <span className="block text-sm font-normal text-sidebar-muted">Llegaron desde Gmail</span>
      </span>
      <span className="inline-flex items-center gap-1 font-bold text-sidebar-highlight">
        Revisar <ChevronRight className="size-5" aria-hidden />
      </span>
    </Link>
  )
}
