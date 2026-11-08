import { ChevronRight, Plus, Wallet } from 'lucide-react'
import { Link } from 'react-router'

import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/app/pages/PageHeader'
import { CURRENCIES, formatMoney, type Currency } from '@/lib/money'
import { cn } from '@/lib/utils'
import { KPI_GRID, LIST_GRID, LIST_ITEM } from '@/lib/layout'
import { accountKindMeta, useAccountBalances, useAccounts, type Account } from './api'

export function AccountsPage() {
  const accounts = useAccounts()
  const balances = useAccountBalances()

  const header = (
    <PageHeader
      title="Cuentas"
      back="/ajustes"
      actions={
        <Button asChild>
          <Link to="/ajustes/cuentas/nueva">
            <Plus aria-hidden /> Nueva
          </Link>
        </Button>
      }
    />
  )

  if (accounts.isPending)
    return (
      <>
        {header}
        <LoadingBlock />
      </>
    )
  if (accounts.isError)
    return (
      <>
        {header}
        <ErrorBlock onRetry={() => void accounts.refetch()} />
      </>
    )

  const active = accounts.data.filter((a) => !a.archived)
  const archived = accounts.data.filter((a) => a.archived)
  const totals = new Map<Currency, number>()
  for (const a of active) {
    totals.set(a.currency, (totals.get(a.currency) ?? 0) + (balances.data?.get(a.id) ?? 0))
  }

  return (
    <>
      {header}
      <div className="flex flex-col gap-4">
        {accounts.data.length === 0 ? (
          <EmptyBlock icon={Wallet} title="Aún no tienes cuentas">
            <p className="text-sm text-muted-foreground">
              Agrega tu cuenta bancaria, tarjeta o efectivo para registrar movimientos.
            </p>
            <Button asChild>
              <Link to="/ajustes/cuentas/nueva">Agregar cuenta</Link>
            </Button>
          </EmptyBlock>
        ) : (
          <>
            {totals.size > 0 && (
              <div className={KPI_GRID}>
                {[...totals]
                  .sort(([a], [b]) => CURRENCIES.indexOf(a) - CURRENCIES.indexOf(b))
                  .map(([currency, total]) => (
                    <Card
                      key={currency}
                      className="border-transparent bg-accent p-4 text-accent-foreground"
                    >
                      <p className="text-sm font-medium">Total {currency}</p>
                      <p
                        className={cn(
                          'tabular text-xl font-bold tracking-tight',
                          total < 0 && 'text-expense',
                        )}
                      >
                        {formatMoney(total, currency)}
                      </p>
                    </Card>
                  ))}
              </div>
            )}
            <AccountList accounts={active} balances={balances.data} />
            {archived.length > 0 && (
              <section aria-labelledby="archived-accounts" className="flex flex-col gap-2">
                <h2
                  id="archived-accounts"
                  className="px-1 text-sm font-medium text-muted-foreground"
                >
                  Archivadas
                </h2>
                <AccountList accounts={archived} balances={balances.data} />
              </section>
            )}
          </>
        )}
      </div>
    </>
  )
}

function AccountList({
  accounts,
  balances,
}: {
  accounts: Account[]
  balances: Map<string, number> | undefined
}) {
  if (accounts.length === 0) return null
  return (
    <Card className={LIST_GRID}>
      {accounts.map((a) => {
        const { icon: Icon, label } = accountKindMeta(a.kind)
        const balance = balances?.get(a.id)
        return (
          <Link
            key={a.id}
            to={`/ajustes/cuentas/${a.id}`}
            className={cn(
              'flex min-h-16 items-center gap-3 px-4 py-2 hover:bg-secondary',
              LIST_ITEM,
            )}
          >
            <span
              className="flex size-10 shrink-0 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: a.color ?? '#0F766E' }}
            >
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-medium">{a.name}</span>
              <span className="truncate text-sm text-muted-foreground">
                {label}
                {a.card_last4 && ` · •••• ${a.card_last4}`}
              </span>
            </span>
            {balance !== undefined && (
              <span className={cn('tabular font-medium', balance < 0 && 'text-expense')}>
                {formatMoney(balance, a.currency)}
              </span>
            )}
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        )
      })}
    </Card>
  )
}
