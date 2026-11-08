import { zodResolver } from '@hookform/resolvers/zod'
import { Archive, ArchiveRestore, LoaderCircle, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import { z } from 'zod'

import { PageHeader } from '@/app/pages/PageHeader'
import { ColorSwatches } from '@/components/ColorSwatches'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FieldError } from '@/components/FieldError'
import { ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { useAccounts, type Account } from '@/features/accounts/api'
import { CATEGORY_ICON_LABELS, CATEGORY_ICONS } from '@/features/categories/icons'
import { toLocalDateKey } from '@/lib/dates'
import { CURRENCIES, CURRENCY_SYMBOL, minorToInput, parseMoneyInput } from '@/lib/money'
import { cn } from '@/lib/utils'
import { useDeleteGoal, useSaveGoal, useSavingsGoals, type GoalProgress } from './api'

const GOAL_ICONS = [
  'piggy-bank',
  'shield-check',
  'plane',
  'house',
  'car',
  'graduation-cap',
  'smartphone',
  'gift',
  'heart-pulse',
  'baby',
  'briefcase',
  'ellipsis',
] as const

const schema = z
  .object({
    name: z.string().trim().min(1, 'Ingresa un nombre.').max(60, 'Máximo 60 caracteres.'),
    currency: z.enum(CURRENCIES),
    target: z.string(),
    targetDate: z.string(),
    accountId: z.string(),
    icon: z.string(),
    color: z.string().nullable(),
  })
  .superRefine((v, ctx) => {
    const n = parseMoneyInput(v.target, v.currency)
    if (n === null || n <= 0)
      ctx.addIssue({
        code: 'custom',
        path: ['target'],
        message: 'Ingresa un monto mayor que cero.',
      })
    if (v.targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(v.targetDate))
      ctx.addIssue({ code: 'custom', path: ['targetDate'], message: 'Fecha no válida.' })
  })
type Values = z.infer<typeof schema>

export function GoalFormPage() {
  const { id } = useParams()
  const goals = useSavingsGoals()
  const accounts = useAccounts()
  const title = id ? 'Editar meta' : 'Nueva meta'
  const back = id ? `/ahorros/${id}` : '/ahorros'

  if ((id && goals.isPending) || accounts.isPending)
    return (
      <>
        <PageHeader narrow title={title} back={back} />
        <LoadingBlock />
      </>
    )
  if ((id && goals.isError) || accounts.isError)
    return (
      <>
        <PageHeader narrow title={title} back={back} />
        <ErrorBlock
          onRetry={() => {
            void goals.refetch()
            void accounts.refetch()
          }}
        />
      </>
    )
  const goal = id ? goals.data?.find((g) => g.goal_id === id) : undefined
  if (id && !goal)
    return (
      <>
        <PageHeader narrow title={title} back={back} />
        <p className="text-muted-foreground">La meta no existe.</p>
      </>
    )
  return (
    <GoalForm key={id ?? 'new'} title={title} back={back} goal={goal} accounts={accounts.data} />
  )
}

function GoalForm({
  title,
  back,
  goal,
  accounts,
}: {
  title: string
  back: string
  goal?: GoalProgress
  accounts: Account[]
}) {
  const navigate = useNavigate()
  const save = useSaveGoal()
  const remove = useDeleteGoal()
  const [serverError, setServerError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const today = toLocalDateKey(new Date())

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: goal
      ? {
          name: goal.name,
          currency: goal.currency,
          target: minorToInput(goal.target_minor, goal.currency),
          targetDate: goal.target_date ?? '',
          accountId: goal.account_id ?? '',
          icon: goal.icon ?? 'piggy-bank',
          color: goal.color,
        }
      : {
          name: '',
          currency: 'CRC',
          target: '',
          targetDate: '',
          accountId: '',
          icon: 'piggy-bank',
          color: '#1C6E41',
        },
  })
  const currency = useWatch({ control, name: 'currency' })
  const accountOptions = accounts.filter(
    (a) => a.currency === currency && (!a.archived || a.id === goal?.account_id),
  )

  const persist = async (v: Values, archived: boolean) => {
    const target = parseMoneyInput(v.target, v.currency)
    if (target === null) return
    setServerError(null)
    try {
      const id = await save.mutateAsync({
        id: goal?.goal_id,
        input: {
          name: v.name.trim(),
          currency: v.currency,
          target_minor: target,
          target_date: v.targetDate || null,
          account_id: v.accountId || null,
          icon: v.icon,
          color: v.color,
          archived,
        },
      })
      navigate(archived ? '/ahorros' : `/ahorros/${id}`)
    } catch {
      setServerError('No se pudo guardar. Revisa tu conexión.')
    }
  }

  return (
    <>
      <PageHeader narrow title={title} back={back} />
      <form
        onSubmit={handleSubmit((v) => persist(v, goal?.archived ?? false))}
        noValidate
        className="mx-auto flex w-full max-w-2xl flex-col gap-4"
      >
        <Card>
          <CardContent className="flex flex-col gap-4 pt-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="goal-name">Nombre</Label>
              <Input
                id="goal-name"
                placeholder="Ej. Fondo de emergencia"
                autoComplete="off"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'goal-name-err' : undefined}
                {...register('name')}
              />
              <FieldError id="goal-name-err" message={errors.name?.message} />
            </div>

            {goal ? (
              <p className="text-sm text-muted-foreground">
                Moneda: {currency === 'CRC' ? 'colones' : 'dólares'} (no se puede cambiar).
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                <p id="goal-currency-label" className="text-sm font-medium">
                  Moneda
                </p>
                <Controller
                  control={control}
                  name="currency"
                  render={({ field }) => (
                    <div
                      role="radiogroup"
                      aria-labelledby="goal-currency-label"
                      className="grid grid-cols-2 gap-2"
                    >
                      {CURRENCIES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          role="radio"
                          aria-checked={field.value === c}
                          onClick={() => {
                            field.onChange(c)
                            setValue('accountId', '')
                          }}
                          className={cn(
                            'min-h-11 rounded-xl border text-sm font-medium',
                            field.value === c
                              ? 'border-primary bg-accent text-accent-foreground'
                              : 'bg-card text-muted-foreground hover:text-foreground',
                          )}
                        >
                          {c === 'CRC' ? '₡ Colones' : '$ Dólares'}
                        </button>
                      ))}
                    </div>
                  )}
                />
              </div>
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="goal-target">Monto objetivo ({CURRENCY_SYMBOL[currency]})</Label>
              <Input
                id="goal-target"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                className="tabular text-lg"
                aria-invalid={Boolean(errors.target)}
                aria-describedby={errors.target ? 'goal-target-err' : undefined}
                {...register('target')}
              />
              <FieldError id="goal-target-err" message={errors.target?.message} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="goal-date">Fecha objetivo (opcional)</Label>
              <Input
                id="goal-date"
                type="date"
                min={goal ? undefined : today}
                aria-invalid={Boolean(errors.targetDate)}
                aria-describedby="goal-date-hint"
                {...register('targetDate')}
              />
              <p id="goal-date-hint" className="text-sm text-muted-foreground">
                Con una fecha calculamos cuánto aportar cada mes.
              </p>
              <FieldError id="goal-date-err" message={errors.targetDate?.message} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="goal-account">Cuenta donde guardas el dinero (opcional)</Label>
              <Select id="goal-account" {...register('accountId')}>
                <option value="">Ninguna</option>
                {accountOptions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <p id="goal-icon-label" className="text-sm font-medium">
                Icono
              </p>
              <Controller
                control={control}
                name="icon"
                render={({ field }) => (
                  <div
                    role="radiogroup"
                    aria-labelledby="goal-icon-label"
                    className="grid grid-cols-6 gap-1"
                  >
                    {GOAL_ICONS.map((key) => {
                      const Icon = CATEGORY_ICONS[key]
                      if (!Icon) return null
                      return (
                        <button
                          key={key}
                          type="button"
                          role="radio"
                          aria-checked={field.value === key}
                          aria-label={`Icono: ${CATEGORY_ICON_LABELS[key] ?? key}`}
                          onClick={() => field.onChange(key)}
                          className={cn(
                            'flex size-11 items-center justify-center rounded-xl border',
                            field.value === key
                              ? 'border-primary bg-accent text-accent-foreground'
                              : 'border-transparent text-muted-foreground hover:bg-secondary',
                          )}
                        >
                          <Icon className="size-5" aria-hidden />
                        </button>
                      )
                    })}
                  </div>
                )}
              />
            </div>

            <div className="flex flex-col gap-2">
              <p id="goal-color-label" className="text-sm font-medium">
                Color
              </p>
              <Controller
                control={control}
                name="color"
                render={({ field }) => (
                  <ColorSwatches
                    value={field.value}
                    onChange={field.onChange}
                    labelledBy="goal-color-label"
                  />
                )}
              />
            </div>
          </CardContent>
        </Card>

        {serverError && (
          <p
            role="alert"
            className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {serverError}
          </p>
        )}

        <Button type="submit" size="lg" disabled={save.isPending}>
          {save.isPending && <LoaderCircle className="animate-spin" aria-hidden />}
          Guardar
        </Button>

        {goal && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={save.isPending}
              onClick={handleSubmit((v) => persist(v, !goal.archived))}
            >
              {goal.archived ? (
                <>
                  <ArchiveRestore aria-hidden /> Restaurar
                </>
              ) : (
                <>
                  <Archive aria-hidden /> Archivar
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="text-destructive"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 aria-hidden /> Eliminar
            </Button>
          </div>
        )}
      </form>

      {goal && (
        <ConfirmDialog
          open={confirmDelete}
          title="¿Eliminar esta meta?"
          description="Se borran también todos sus aportes y retiros. Si solo quieres ocultarla, archívala."
          confirmLabel="Eliminar"
          destructive
          pending={remove.isPending}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            try {
              await remove.mutateAsync(goal.goal_id)
              navigate('/ahorros')
            } catch {
              setConfirmDelete(false)
              setServerError('No se pudo eliminar. Revisa tu conexión.')
            }
          }}
        />
      )}
    </>
  )
}
