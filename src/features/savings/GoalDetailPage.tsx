import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle, Minus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useParams } from 'react-router'
import { z } from 'zod'

import { PageHeader } from '@/app/pages/PageHeader'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FieldError } from '@/components/FieldError'
import { ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAccounts } from '@/features/accounts/api'
import { CategoryIcon } from '@/features/categories/CategoryIcon'
import { dayKeyToOccurredAt, formatDate, toLocalDateKey } from '@/lib/dates'
import {
  CURRENCY_SYMBOL,
  formatMoney,
  minorToInput,
  parseMoneyInput,
  type Currency,
} from '@/lib/money'
import { cn } from '@/lib/utils'
import {
  isNegativeBalanceError,
  useAddMovement,
  useDeleteMovement,
  useGoalMovements,
  useSavingsGoals,
  useUpdateMovement,
  type GoalProgress,
  type SavingsMovement,
} from './api'
import { GoalBar, GoalPlanLine } from './GoalProgress'
import { goalPlan } from './plan'

export function GoalDetailPage() {
  const { id } = useParams()
  const goals = useSavingsGoals()
  const movements = useGoalMovements(id)
  const accounts = useAccounts()
  // null = closed; otherwise a new deposit/withdrawal or the movement being edited.
  const [form, setForm] = useState<{
    mode: 'deposit' | 'withdraw'
    movement?: SavingsMovement
  } | null>(null)

  if (goals.isPending)
    return (
      <>
        <PageHeader title="Meta" back="/ahorros" />
        <LoadingBlock />
      </>
    )
  if (goals.isError)
    return (
      <>
        <PageHeader title="Meta" back="/ahorros" />
        <ErrorBlock onRetry={() => void goals.refetch()} />
      </>
    )
  const goal = goals.data.find((g) => g.goal_id === id)
  if (!goal)
    return (
      <>
        <PageHeader title="Meta" back="/ahorros" />
        <p className="text-muted-foreground">La meta no existe.</p>
      </>
    )

  const saved = goal.saved_minor ?? 0
  const today = toLocalDateKey(new Date())
  const plan = goalPlan(saved, goal.target_minor, goal.target_date, today)
  const account = accounts.data?.find((a) => a.id === goal.account_id)

  return (
    <>
      <PageHeader
        title={goal.name}
        back="/ahorros"
        actions={
          <Button asChild variant="outline">
            <Link to={`/ahorros/${goal.goal_id}/editar`}>
              <Pencil aria-hidden /> Editar
            </Link>
          </Button>
        }
      />
      <div className="flex max-w-lg flex-col gap-4 lg:grid lg:max-w-none lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4 lg:sticky lg:top-4">
          <Card>
            <CardContent className="flex flex-col gap-3 pt-5">
              <div className="flex items-center gap-3">
                <CategoryIcon icon={goal.icon ?? 'piggy-bank'} color={goal.color} />
                <div className="flex flex-col">
                  <span className="numeral text-2xl font-extrabold">
                    {formatMoney(saved, goal.currency)}
                  </span>
                  <span className="tabular text-sm text-muted-foreground">
                    de {formatMoney(goal.target_minor, goal.currency)} · {plan.pct} %
                  </span>
                </div>
              </div>
              <GoalBar plan={plan} label={`Avance de ${goal.name}`} />
              <GoalPlanLine plan={plan} currency={goal.currency} />
              <dl className="grid grid-cols-2 gap-2 border-t pt-3 text-sm">
                <dt className="text-muted-foreground">Fecha objetivo</dt>
                <dd className="text-right">
                  {goal.target_date ? formatDate(`${goal.target_date}T12:00:00Z`) : 'Sin fecha'}
                </dd>
                <dt className="text-muted-foreground">Cuenta</dt>
                <dd className="truncate text-right">{account?.name ?? 'Ninguna'}</dd>
              </dl>
            </CardContent>
          </Card>

          {form ? (
            <MovementForm
              key={form.movement?.id ?? form.mode}
              goal={goal}
              saved={saved}
              today={today}
              mode={form.mode}
              movement={form.movement}
              onDone={() => setForm(null)}
            />
          ) : (
            !goal.archived && (
              <div className="grid grid-cols-2 gap-2">
                <Button size="lg" onClick={() => setForm({ mode: 'deposit' })}>
                  <Plus aria-hidden /> Aportar
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => setForm({ mode: 'withdraw' })}
                  disabled={saved <= 0}
                >
                  <Minus aria-hidden /> Retirar
                </Button>
              </div>
            )
          )}
        </div>

        <section aria-labelledby="movements-title" className="flex flex-col gap-2">
          <h2 id="movements-title" className="px-1 text-sm font-medium text-muted-foreground">
            Historial
          </h2>
          {movements.isPending ? (
            <LoadingBlock />
          ) : movements.isError ? (
            <ErrorBlock onRetry={() => void movements.refetch()} />
          ) : movements.data.length === 0 ? (
            <Card className="p-4 text-sm text-muted-foreground">Aún no hay aportes.</Card>
          ) : (
            <MovementList
              movements={movements.data}
              currency={goal.currency}
              onEdit={(movement) =>
                setForm({ mode: movement.amount_minor > 0 ? 'deposit' : 'withdraw', movement })
              }
            />
          )}
        </section>
      </div>
    </>
  )
}

const movementSchema = z.object({
  amount: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida.'),
  note: z.string().max(200, 'Máximo 200 caracteres.'),
})
type MovementValues = z.infer<typeof movementSchema>

interface MovementFormProps {
  goal: GoalProgress
  saved: number
  today: string
  mode: 'deposit' | 'withdraw'
  /** When set, the form edits this movement. */
  movement?: SavingsMovement
  onDone: () => void
}

function MovementForm({ goal, saved, today, mode, movement, onDone }: MovementFormProps) {
  const add = useAddMovement()
  const update = useUpdateMovement()
  const cardRef = useRef<HTMLDivElement>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<MovementValues>({
    resolver: zodResolver(movementSchema),
    defaultValues: movement
      ? {
          amount: minorToInput(Math.abs(movement.amount_minor), goal.currency),
          date: toLocalDateKey(movement.occurred_at),
          note: movement.note ?? '',
        }
      : { amount: '', date: today, note: '' },
  })

  useEffect(() => {
    cardRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' })
  }, [])

  // Saved amount without this movement (what a withdrawal can take when editing).
  const available = saved - (movement?.amount_minor ?? 0)

  const onSubmit = handleSubmit(async (v) => {
    const amount = parseMoneyInput(v.amount, goal.currency)
    if (amount === null || amount <= 0)
      return setError('amount', { message: 'Ingresa un monto mayor que cero.' })
    if (v.date > today) return setError('date', { message: 'La fecha no puede ser futura.' })
    if (mode === 'withdraw' && amount > available)
      return setError('amount', {
        message: `Solo tienes ${formatMoney(available, goal.currency)} ahorrados en esta meta.`,
      })
    setServerError(null)
    const amountMinor = mode === 'withdraw' ? -amount : amount
    // Same day as before keeps the exact original time.
    const occurredAt =
      movement && toLocalDateKey(movement.occurred_at) === v.date
        ? movement.occurred_at
        : dayKeyToOccurredAt(v.date)
    try {
      if (movement) {
        await update.mutateAsync({
          id: movement.id,
          input: {
            amount_minor: amountMinor,
            occurred_at: occurredAt,
            note: v.note.trim() || null,
          },
        })
      } else {
        await add.mutateAsync({
          goal_id: goal.goal_id,
          amount_minor: amountMinor,
          occurred_at: occurredAt,
          note: v.note.trim() || null,
        })
      }
      onDone()
    } catch (e) {
      setServerError(
        isNegativeBalanceError(e)
          ? movement
            ? 'Con ese cambio la meta quedaría en negativo.'
            : 'No puedes retirar más de lo ahorrado.'
          : 'No se pudo guardar. Revisa tu conexión.',
      )
    }
  })

  const title = movement
    ? mode === 'deposit'
      ? 'Editar aporte'
      : 'Editar retiro'
    : mode === 'deposit'
      ? 'Nuevo aporte'
      : 'Nuevo retiro'
  const pending = add.isPending || update.isPending
  return (
    <Card ref={cardRef} className="scroll-mt-4">
      <form onSubmit={onSubmit} noValidate aria-label={title}>
        <CardContent className="flex flex-col gap-4 pt-5">
          <h2 className="font-semibold">{title}</h2>
          <div className="flex flex-col gap-2">
            <Label htmlFor="mov-amount">Monto ({CURRENCY_SYMBOL[goal.currency]})</Label>
            <Input
              id="mov-amount"
              inputMode="decimal"
              autoComplete="off"
              className="tabular text-lg"
              aria-invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? 'mov-amount-err' : undefined}
              {...register('amount')}
            />
            <FieldError id="mov-amount-err" message={errors.amount?.message} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="mov-date">Fecha</Label>
            <Input
              id="mov-date"
              type="date"
              max={today}
              aria-invalid={Boolean(errors.date)}
              {...register('date')}
            />
            <FieldError id="mov-date-err" message={errors.date?.message} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="mov-note">Nota (opcional)</Label>
            <Input id="mov-note" maxLength={200} autoComplete="off" {...register('note')} />
            <FieldError id="mov-note-err" message={errors.note?.message} />
          </div>
          {serverError && (
            <p
              role="alert"
              className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {serverError}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="ghost" onClick={onDone}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <LoaderCircle className="animate-spin" aria-hidden />}
              Guardar
            </Button>
          </div>
        </CardContent>
      </form>
    </Card>
  )
}

function MovementList({
  movements,
  currency,
  onEdit,
}: {
  movements: SavingsMovement[]
  currency: Currency
  onEdit: (movement: SavingsMovement) => void
}) {
  const remove = useDeleteMovement()
  const [toDelete, setToDelete] = useState<SavingsMovement | null>(null)
  const [error, setError] = useState<string | null>(null)

  return (
    <>
      {error && (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <Card className="divide-y overflow-hidden">
        {movements.map((m) => {
          const deposit = m.amount_minor > 0
          const date = formatDate(m.occurred_at)
          return (
            <div key={m.id} className="flex min-h-14 items-center gap-3 py-1 pr-1 pl-4">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium">{deposit ? 'Aporte' : 'Retiro'}</span>
                <span className="truncate text-sm text-muted-foreground">
                  {date}
                  {m.note && ` · ${m.note}`}
                </span>
              </div>
              <span
                className={cn('tabular font-semibold', deposit ? 'text-income' : 'text-expense')}
              >
                {deposit ? '+' : '−'}
                {formatMoney(Math.abs(m.amount_minor), currency)}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Editar ${deposit ? 'aporte' : 'retiro'} del ${date}`}
                onClick={() => {
                  setError(null)
                  onEdit(m)
                }}
              >
                <Pencil className="text-muted-foreground" aria-hidden />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Eliminar ${deposit ? 'aporte' : 'retiro'} del ${date}`}
                onClick={() => {
                  setError(null)
                  setToDelete(m)
                }}
              >
                <Trash2 className="text-muted-foreground" aria-hidden />
              </Button>
            </div>
          )
        })}
      </Card>
      <ConfirmDialog
        open={toDelete !== null}
        title={`¿Eliminar este ${toDelete && toDelete.amount_minor > 0 ? 'aporte' : 'retiro'}?`}
        description="Cambia el total ahorrado de la meta. Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        destructive
        pending={remove.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return
          try {
            await remove.mutateAsync(toDelete.id)
          } catch (e) {
            setError(
              isNegativeBalanceError(e)
                ? 'No se puede eliminar: la meta quedaría en negativo. Elimina antes los retiros.'
                : 'No se pudo eliminar. Revisa tu conexión.',
            )
          }
          setToDelete(null)
        }}
      />
    </>
  )
}
