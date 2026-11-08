import { PiggyBank, Plus } from 'lucide-react'
import { Link } from 'react-router'

import { PageHeader } from '@/app/pages/PageHeader'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { CategoryIcon } from '@/features/categories/CategoryIcon'
import { formatDate, toLocalDateKey } from '@/lib/dates'
import { CURRENCIES, formatMoney } from '@/lib/money'
import { CARD_GRID, KPI_GRID } from '@/lib/layout'
import { useSavingsGoals, type GoalProgress } from './api'
import { GoalBar, GoalPlanLine } from './GoalProgress'
import { goalPlan } from './plan'

export function SavingsPage() {
  const goals = useSavingsGoals()
  const header = (
    <PageHeader
      title="Ahorros"
      actions={
        <Button asChild>
          <Link to="/ahorros/nueva">
            <Plus aria-hidden /> Nueva meta
          </Link>
        </Button>
      }
    />
  )

  if (goals.isPending)
    return (
      <>
        {header}
        <LoadingBlock />
      </>
    )
  if (goals.isError)
    return (
      <>
        {header}
        <ErrorBlock onRetry={() => void goals.refetch()} />
      </>
    )

  const active = goals.data.filter((g) => !g.archived)
  const archived = goals.data.filter((g) => g.archived)
  const totals = CURRENCIES.map((currency) => ({
    currency,
    saved: active
      .filter((g) => g.currency === currency)
      .reduce((s, g) => s + (g.saved_minor ?? 0), 0),
    count: active.filter((g) => g.currency === currency).length,
  })).filter((t) => t.count > 0)

  return (
    <>
      {header}
      <div className="flex flex-col gap-4">
        {goals.data.length === 0 ? (
          <EmptyBlock icon={PiggyBank} title="Aún no tienes metas de ahorro">
            <p className="text-sm text-muted-foreground">
              Define cuánto quieres juntar y para cuándo; te sugerimos cuánto aportar cada mes.
            </p>
            <Button asChild>
              <Link to="/ahorros/nueva">Crear meta</Link>
            </Button>
          </EmptyBlock>
        ) : (
          <>
            {totals.length > 0 && (
              <div className={KPI_GRID}>
                {totals.map((t) => (
                  <Card
                    key={t.currency}
                    className="border-transparent bg-accent p-4 text-accent-foreground"
                  >
                    <p className="text-sm font-medium">Ahorrado ({t.currency})</p>
                    <p className="tabular text-xl font-bold tracking-tight">
                      {formatMoney(t.saved, t.currency)}
                    </p>
                  </Card>
                ))}
              </div>
            )}
            <div className={CARD_GRID}>
              {active.map((g) => (
                <GoalCard key={g.goal_id} goal={g} />
              ))}
            </div>
            {archived.length > 0 && (
              <section aria-labelledby="archived-goals" className="flex flex-col gap-2">
                <h2 id="archived-goals" className="px-1 text-sm font-medium text-muted-foreground">
                  Archivadas
                </h2>
                <div className={CARD_GRID}>
                  {archived.map((g) => (
                    <GoalCard key={g.goal_id} goal={g} />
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

function GoalCard({ goal }: { goal: GoalProgress }) {
  const saved = goal.saved_minor ?? 0
  const plan = goalPlan(saved, goal.target_minor, goal.target_date, toLocalDateKey(new Date()))
  return (
    <Link
      to={`/ahorros/${goal.goal_id}`}
      className="block min-w-0 rounded-[18px] focus-visible:outline-2"
    >
      <Card className="flex h-full flex-col gap-3 p-4 transition-[transform,box-shadow,background-color] hover:bg-secondary/60 hover:shadow-md motion-safe:hover:-translate-y-0.5">
        <div className="flex items-center gap-3">
          <CategoryIcon icon={goal.icon ?? 'piggy-bank'} color={goal.color} />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate font-medium">{goal.name}</span>
            <span className="text-sm text-muted-foreground">
              {goal.target_date
                ? `Para el ${formatDate(`${goal.target_date}T12:00:00Z`)}`
                : 'Sin fecha'}
            </span>
          </div>
          <span className="tabular text-sm font-semibold">{plan.pct} %</span>
        </div>
        <GoalBar plan={plan} label={`Avance de ${goal.name}`} />
        <p className="tabular text-sm text-muted-foreground">
          {formatMoney(saved, goal.currency)} de {formatMoney(goal.target_minor, goal.currency)}
        </p>
        <GoalPlanLine plan={plan} currency={goal.currency} />
      </Card>
    </Link>
  )
}
