import { useQuery } from '@tanstack/react-query'
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  Circle,
  CircleCheck,
  Inbox,
  LayoutDashboard,
} from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router'

import { OfflineBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { accountKindMeta, useAccountBalances, useAccounts } from '@/features/accounts/api'
import { useBudgetProgress } from '@/features/budgets/api'
import { BudgetBar, BudgetStateBadge } from '@/features/budgets/BudgetBar'
import { budgetStatus, summarizeBudgets } from '@/features/budgets/status'
import { useCategories, useSeedCategories } from '@/features/categories/api'
import { useSavingsGoals } from '@/features/savings/api'
import { GoalBar } from '@/features/savings/GoalProgress'
import { goalPlan } from '@/features/savings/plan'
import { useReviewCount } from '@/features/review/api'
import { useRecentTransactions } from '@/features/summary/api'
import { TransactionRow } from '@/features/transactions/TransactionRow'
import { useOnline } from '@/hooks/useOnline'
import { monthKey, toLocalDateKey } from '@/lib/dates'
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

export function HomePage() {
  const accounts = useAccounts()
  const categories = useCategories()
  const balances = useAccountBalances()
  const month = monthKey()
  const summary = useMonthSummary(month)
  const online = useOnline()

  const needsAccounts = accounts.data?.length === 0
  const needsCategories = categories.data?.length === 0
  const active = (accounts.data ?? []).filter((a) => !a.archived)
  // Show the currencies the user actually has accounts in (CRC first).
  const currencies: Currency[] = CURRENCIES.filter(
    (c) => c === 'CRC' || active.some((a) => a.currency === c),
  )

  return (
    <>
      <PageHeader
        title="Inicio"
        actions={
          <Button asChild variant="outline">
            <Link to="/resumen">
              <LayoutDashboard aria-hidden /> Ver resumen
            </Link>
          </Button>
        }
      />
      <div className="flex flex-col gap-4">
        <ReviewNotice />

        {(needsAccounts || needsCategories) && (
          <SetupCard needsAccounts={needsAccounts} needsCategories={needsCategories} />
        )}

        {!online && !summary.data && <OfflineBlock />}

        {summary.data && (
          <div
            className={cn(
              currencies.length > 1 &&
                // Phone: swipe between currencies (the next one peeks in). Desktop: side by side.
                '-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-2 lg:gap-4 lg:overflow-visible lg:px-0 lg:pb-0 [&>*]:w-[86%] [&>*]:shrink-0 [&>*]:snap-start lg:[&>*]:w-auto',
            )}
          >
            {currencies.map((currency) => {
              const row = summary.data?.find((r) => r.currency === currency)
              return (
                <BalanceHero
                  key={currency}
                  currency={currency}
                  income={Number(row?.income_minor ?? 0)}
                  expense={Number(row?.expense_minor ?? 0)}
                />
              )
            })}
          </div>
        )}

        {/* Phone: one column (budget, recent, savings, accounts). Desktop: recent on the left,
            the rest on the right. `contents` lets `order` work on the phone layout. */}
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
          <div className="stagger contents lg:flex lg:flex-col lg:gap-4">
            <RecentCard month={month} className="order-2" />
          </div>
          <div className="stagger contents lg:flex lg:flex-col lg:gap-4">
            <BudgetSummaryCard month={month} className="order-1" />
            <SavingsSummaryCard className="order-3" />
            {active.length > 0 && (
              <Card className="order-4">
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
                          <span
                            className={cn('tabular font-medium', balance < 0 && 'text-expense')}
                          >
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
      </div>
    </>
  )
}

/** The month's balance: the one number this screen is about, on the brand surface. */
function BalanceHero({
  currency,
  income,
  expense,
}: {
  currency: Currency
  income: number
  expense: number
}) {
  const balance = income - expense
  return (
    <section
      aria-label={`Balance del mes en ${currency}`}
      className="hero-surface rounded-[20px] p-5 shadow-[0_14px_32px_-14px_rgb(15_118_110/0.55)] sm:p-6"
    >
      <p className="text-sm font-medium text-hero-muted">Balance del mes ({currency})</p>
      <p className="tabular mt-1 text-4xl font-bold tracking-tight sm:text-5xl">
        {formatMoney(balance, currency)}
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-2 sm:gap-3">
        <div className="rounded-2xl bg-black/15 px-3 py-2.5">
          <dt className="flex items-center gap-1 text-xs font-medium text-hero-muted">
            <ArrowUpRight className="size-4" aria-hidden /> Ingresos
          </dt>
          <dd className="tabular truncate text-base font-semibold sm:text-lg">
            {formatMoney(income, currency)}
          </dd>
        </div>
        <div className="rounded-2xl bg-black/15 px-3 py-2.5">
          <dt className="flex items-center gap-1 text-xs font-medium text-hero-muted">
            <ArrowDownRight className="size-4" aria-hidden /> Gastos
          </dt>
          <dd className="tabular truncate text-base font-semibold sm:text-lg">
            {formatMoney(expense, currency)}
          </dd>
        </div>
      </dl>
    </section>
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

function BudgetSummaryCard({ month, className }: { month: string; className?: string }) {
  const progress = useBudgetProgress(month)
  if (!progress.data) return null
  const totals = summarizeBudgets(progress.data)
  return (
    <Card className={className}>
      <CardHeader className="flex-row items-center justify-between pb-2">
        <CardTitle>Presupuesto del mes</CardTitle>
        <Button asChild variant="link" className="px-0">
          <Link to="/presupuesto">{totals.length ? 'Ver detalle' : 'Crear presupuesto'}</Link>
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {totals.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aún no tienes presupuesto este mes. Define cuánto quieres gastar por categoría.
          </p>
        ) : (
          totals.map((t) => {
            const status = budgetStatus(t.spent, t.limit)
            return (
              <div key={t.currency} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="tabular text-sm text-muted-foreground">
                    {formatMoney(t.spent, t.currency)} de {formatMoney(t.limit, t.currency)}
                  </span>
                  <BudgetStateBadge status={status} />
                </div>
                <BudgetBar status={status} label={`Gasto vs. presupuesto ${t.currency}`} />
              </div>
            )
          })
        )}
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

function ReviewNotice() {
  const count = useReviewCount()
  if (count === 0) return null
  return (
    <Link
      to="/revisar"
      className="flex min-h-14 items-center gap-3 rounded-[18px] border border-primary/40 bg-accent px-4 py-3 text-accent-foreground hover:bg-accent/80"
    >
      <Inbox className="size-5 shrink-0" aria-hidden />
      <span className="flex-1 font-medium">
        {count === 1
          ? 'Tienes 1 comprobante por revisar'
          : `Tienes ${count} comprobantes por revisar`}
      </span>
      <ChevronRight className="size-5 shrink-0" aria-hidden />
    </Link>
  )
}
