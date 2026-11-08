import { CalendarClock, CircleCheck, HandCoins, Plus } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'

import { PageHeader } from '@/app/pages/PageHeader'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { formatDate, toLocalDateKey } from '@/lib/dates'
import { CURRENCIES, formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { CARD_GRID, KPI_GRID, TABS_WIDTH } from '@/lib/layout'
import {
  directionParam,
  effectiveInstallment,
  LOAN_STATE_LABEL,
  loanState,
  nextDueDate,
  nextDueLabel,
  useLoans,
  type LoanBalance,
  type LoanDirection,
} from './api'

const TABS: { value: LoanDirection; label: string; param: string }[] = [
  { value: 'borrowed', label: 'Debo', param: 'debo' },
  { value: 'lent', label: 'Me deben', param: 'me-deben' },
]

export function LoansPage() {
  const [params, setParams] = useSearchParams()
  const direction: LoanDirection = params.get('tipo') === 'me-deben' ? 'lent' : 'borrowed'
  const loans = useLoans()

  const header = (
    <PageHeader
      title="Préstamos"
      actions={
        <Button asChild>
          <Link to={`/prestamos/nuevo?tipo=${directionParam(direction)}`}>
            <Plus aria-hidden /> Nuevo
          </Link>
        </Button>
      }
    />
  )

  const tabs = (
    <div
      role="tablist"
      aria-label="Tipo de préstamo"
      className={cn('grid grid-cols-2 gap-2', TABS_WIDTH)}
    >
      {TABS.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={direction === t.value}
          onClick={() => setParams({ tipo: t.param }, { replace: true, preventScrollReset: true })}
          className={cn(
            'min-h-11 rounded-xl border text-sm font-medium',
            direction === t.value
              ? 'border-primary bg-accent text-accent-foreground'
              : 'bg-card text-muted-foreground hover:text-foreground',
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  )

  if (loans.isPending)
    return (
      <>
        {header}
        {tabs}
        <LoadingBlock />
      </>
    )
  if (loans.isError)
    return (
      <>
        {header}
        {tabs}
        <ErrorBlock onRetry={() => void loans.refetch()} />
      </>
    )

  const ofKind = loans.data.filter((l) => l.direction === direction)
  const active = ofKind.filter((l) => loanState(l) === 'active')
  const closed = ofKind.filter((l) => loanState(l) !== 'active')
  const totals = CURRENCIES.map((currency) => ({
    currency,
    outstanding: active
      .filter((l) => l.currency === currency)
      .reduce((s, l) => s + (l.outstanding_minor ?? 0), 0),
    count: active.filter((l) => l.currency === currency).length,
  })).filter((t) => t.count > 0)

  return (
    <>
      {header}
      <div className="flex flex-col gap-4">
        {tabs}
        {ofKind.length === 0 ? (
          <EmptyBlock
            icon={HandCoins}
            title={direction === 'borrowed' ? 'No tienes deudas registradas' : 'Nadie te debe'}
          >
            <p className="text-sm text-muted-foreground">
              {direction === 'borrowed'
                ? 'Registra préstamos o créditos para ver tu saldo pendiente y la próxima cuota.'
                : 'Registra lo que prestaste para llevar el control de lo que te pagan.'}
            </p>
            <Button asChild>
              <Link to={`/prestamos/nuevo?tipo=${directionParam(direction)}`}>
                Registrar préstamo
              </Link>
            </Button>
          </EmptyBlock>
        ) : (
          <>
            {totals.length > 0 && (
              <div className={KPI_GRID}>
                {totals.map((t) => (
                  <Card key={t.currency} className="p-4">
                    <p className="text-sm text-muted-foreground">
                      {direction === 'borrowed' ? 'Debes' : 'Te deben'} ({t.currency})
                    </p>
                    <p
                      className={cn(
                        'numeral text-xl font-extrabold',
                        direction === 'borrowed' ? 'text-expense' : 'text-income',
                      )}
                    >
                      {formatMoney(t.outstanding, t.currency)}
                    </p>
                  </Card>
                ))}
              </div>
            )}
            <div className={CARD_GRID}>
              {active.map((l) => (
                <LoanCard key={l.loan_id} loan={l} />
              ))}
            </div>
            {closed.length > 0 && (
              <section aria-labelledby="closed-loans" className="flex flex-col gap-2">
                <h2 id="closed-loans" className="px-1 text-sm font-medium text-muted-foreground">
                  Pagados o cancelados
                </h2>
                <div className={CARD_GRID}>
                  {closed.map((l) => (
                    <LoanCard key={l.loan_id} loan={l} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </>
  )
}

function LoanCard({ loan }: { loan: LoanBalance }) {
  const state = loanState(loan)
  const outstanding = loan.outstanding_minor ?? 0
  const paidPct =
    loan.principal_minor > 0
      ? Math.floor(((loan.paid_principal_minor ?? 0) * 100) / loan.principal_minor)
      : 0
  const installment = effectiveInstallment(loan)
  const next = state === 'active' ? nextDueDate(loan) : null
  const overdue = next !== null && next.date < toLocalDateKey(new Date())

  return (
    <Link
      to={`/prestamos/${loan.loan_id}`}
      className="block min-w-0 rounded-[18px] focus-visible:outline-2"
    >
      <Card className="flex h-full flex-col gap-3 p-4 transition-[transform,box-shadow,background-color] hover:bg-secondary/60 hover:shadow-md motion-safe:hover:-translate-y-0.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium">{loan.counterparty}</span>
            <span className="text-sm text-muted-foreground">
              {state === 'active' ? 'Saldo pendiente' : LOAN_STATE_LABEL[state]}
            </span>
          </div>
          <span className="tabular shrink-0 text-lg font-semibold">
            {formatMoney(outstanding, loan.currency)}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={`Pagado de ${loan.counterparty}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(paidPct, 100)}
          aria-valuetext={`${paidPct} % pagado`}
          className="h-3 w-full overflow-hidden rounded-full bg-secondary"
        >
          <div
            className={cn('h-full rounded-full', state === 'paid' ? 'bg-income' : 'bg-foreground')}
            style={{ width: `${Math.min(paidPct, 100)}%` }}
          />
        </div>
        <p className="tabular text-sm text-muted-foreground">
          {paidPct} % pagado de {formatMoney(loan.principal_minor, loan.currency)}
        </p>
        {state === 'paid' ? (
          <p className="flex items-center gap-1.5 text-sm font-medium text-income">
            <CircleCheck className="size-4" aria-hidden /> Pagado
          </p>
        ) : next ? (
          <p
            className={cn(
              'flex items-start gap-1.5 text-sm',
              overdue ? 'font-medium text-amber-700 dark:text-amber-400' : 'text-foreground',
            )}
          >
            <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              {nextDueLabel(next, loan.direction, overdue)}
              {formatDate(`${next.date}T12:00:00Z`)}
              {installment !== null && (
                <>
                  {' · '}
                  <span className="tabular">{formatMoney(installment, loan.currency)}</span>
                </>
              )}
            </span>
          </p>
        ) : null}
      </Card>
    </Link>
  )
}
