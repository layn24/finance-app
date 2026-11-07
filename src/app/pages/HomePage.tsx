import { useQuery } from '@tanstack/react-query'
import { ArrowDownRight, ArrowUpRight, ChevronRight, CircleCheck, Circle } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { accountKindMeta, useAccountBalances, useAccounts } from '@/features/accounts/api'
import { useCategories, useSeedCategories } from '@/features/categories/api'
import { monthKey } from '@/lib/dates'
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

  const needsAccounts = accounts.data?.length === 0
  const needsCategories = categories.data?.length === 0
  const active = (accounts.data ?? []).filter((a) => !a.archived)
  // Show the currencies the user actually has accounts in (CRC first).
  const currencies: Currency[] = CURRENCIES.filter(
    (c) => c === 'CRC' || active.some((a) => a.currency === c),
  )

  return (
    <>
      <PageHeader title="Inicio" />
      <div className="flex flex-col gap-4">
        {(needsAccounts || needsCategories) && (
          <SetupCard needsAccounts={needsAccounts} needsCategories={needsCategories} />
        )}

        {currencies.map((currency) => {
          const row = summary.data?.find((r) => r.currency === currency)
          const income = Number(row?.income_minor ?? 0)
          const expense = Number(row?.expense_minor ?? 0)
          return (
            <div key={currency} className="grid grid-cols-2 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card className="col-span-2">
                <CardHeader>
                  <CardDescription>Balance del mes ({currency})</CardDescription>
                  <CardTitle
                    className={cn('tabular text-3xl', income - expense < 0 && 'text-expense')}
                  >
                    {formatMoney(income - expense, currency)}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription className="flex items-center gap-1">
                    <ArrowUpRight className="size-4 text-income" aria-hidden /> Ingresos
                  </CardDescription>
                  <CardTitle className="tabular text-lg text-income sm:text-xl">
                    {formatMoney(income, currency)}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription className="flex items-center gap-1">
                    <ArrowDownRight className="size-4 text-expense" aria-hidden /> Gastos
                  </CardDescription>
                  <CardTitle className="tabular text-lg text-expense sm:text-xl">
                    {formatMoney(expense, currency)}
                  </CardTitle>
                </CardHeader>
              </Card>
            </div>
          )
        })}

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
    </>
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
