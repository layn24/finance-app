import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { z } from 'zod'

import { PageHeader } from '@/app/pages/PageHeader'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FieldError } from '@/components/FieldError'
import { ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { useCategories, type Category } from '@/features/categories/api'
import { formatMonth, monthKey, parseMonthParam } from '@/lib/dates'
import { CURRENCIES, CURRENCY_SYMBOL, minorToInput, parseMoneyInput } from '@/lib/money'
import { cn } from '@/lib/utils'
import { useBudgetProgress, useDeleteBudget, useSaveBudget, type BudgetProgress } from './api'

const schema = z
  .object({
    categoryId: z.string().min(1, 'Elige una categoría.'),
    currency: z.enum(CURRENCIES),
    amount: z.string(),
    rollover: z.boolean(),
  })
  .superRefine((v, ctx) => {
    const n = parseMoneyInput(v.amount, v.currency)
    if (n === null || n <= 0)
      ctx.addIssue({
        code: 'custom',
        path: ['amount'],
        message: 'Ingresa un monto mayor que cero.',
      })
  })
type Values = z.infer<typeof schema>

export function BudgetFormPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const month = parseMonthParam(params.get('mes')) ?? monthKey()
  const back = `/presupuesto?mes=${month.slice(0, 7)}`
  const progress = useBudgetProgress(month)
  const categories = useCategories()
  const title = id ? 'Editar presupuesto' : 'Nuevo presupuesto'

  if (progress.isPending || categories.isPending)
    return (
      <>
        <PageHeader narrow title={title} back={back} />
        <LoadingBlock />
      </>
    )
  if (progress.isError || categories.isError)
    return (
      <>
        <PageHeader narrow title={title} back={back} />
        <ErrorBlock
          onRetry={() => {
            void progress.refetch()
            void categories.refetch()
          }}
        />
      </>
    )
  const budget = id ? progress.data.find((b) => b.budget_id === id) : undefined
  if (id && !budget)
    return (
      <>
        <PageHeader narrow title={title} back={back} />
        <p className="text-muted-foreground">El presupuesto no existe en este mes.</p>
      </>
    )
  return (
    <BudgetForm
      key={id ?? 'new'}
      title={title}
      back={back}
      month={month}
      budget={budget}
      existing={progress.data}
      categories={categories.data.filter((c) => c.kind === 'expense')}
    />
  )
}

interface FormProps {
  title: string
  back: string
  month: string
  budget?: BudgetProgress
  existing: BudgetProgress[]
  categories: Category[]
}

function BudgetForm({ title, back, month, budget, existing, categories }: FormProps) {
  const navigate = useNavigate()
  const save = useSaveBudget()
  const remove = useDeleteBudget()
  const [serverError, setServerError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: budget
      ? {
          categoryId: budget.category_id,
          currency: budget.currency,
          amount: minorToInput(budget.budget_minor, budget.currency),
          rollover: budget.rollover,
        }
      : { categoryId: '', currency: 'CRC', amount: '', rollover: false },
  })
  const currency = useWatch({ control, name: 'currency' })
  // When creating, hide categories that already have a budget in this month and currency.
  const taken = new Set(existing.filter((b) => b.currency === currency).map((b) => b.category_id))
  const options = budget
    ? categories.filter((c) => c.id === budget.category_id)
    : categories.filter((c) => !c.archived && !taken.has(c.id))

  const onSubmit = handleSubmit(async (v) => {
    setServerError(null)
    const amount = parseMoneyInput(v.amount, v.currency)
    if (amount === null) return
    try {
      await save.mutateAsync({
        id: budget?.budget_id,
        input: {
          category_id: v.categoryId,
          month,
          currency: v.currency,
          amount_minor: amount,
          rollover: v.rollover,
        },
      })
      navigate(back)
    } catch (e) {
      setServerError(
        (e as { code?: string } | null)?.code === '23505'
          ? 'Esa categoría ya tiene presupuesto en este mes y moneda.'
          : 'No se pudo guardar. Revisa tu conexión.',
      )
    }
  })

  return (
    <>
      <PageHeader narrow title={title} back={back} />
      <form onSubmit={onSubmit} noValidate className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        <p className="text-sm text-muted-foreground">{formatMonth(month)}</p>
        <Card>
          <CardContent className="flex flex-col gap-4 pt-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="bud-category">Categoría</Label>
              {options.length === 0 && !budget ? (
                <p className="text-sm text-muted-foreground">
                  Todas tus categorías de gasto ya tienen presupuesto en este mes.{' '}
                  <Link to="/ajustes/categorias/nueva" className="text-primary-ink underline">
                    Crear categoría
                  </Link>
                </p>
              ) : (
                <Select
                  id="bud-category"
                  disabled={Boolean(budget)}
                  aria-invalid={Boolean(errors.categoryId)}
                  aria-describedby={errors.categoryId ? 'bud-category-err' : undefined}
                  {...register('categoryId')}
                >
                  {!budget && <option value="">Elige una categoría</option>}
                  {options.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              )}
              <FieldError id="bud-category-err" message={errors.categoryId?.message} />
            </div>

            {!budget && (
              <div className="flex flex-col gap-2">
                <p id="bud-currency-label" className="text-sm font-medium">
                  Moneda
                </p>
                <Controller
                  control={control}
                  name="currency"
                  render={({ field }) => (
                    <div
                      role="radiogroup"
                      aria-labelledby="bud-currency-label"
                      className="grid grid-cols-2 gap-2"
                    >
                      {CURRENCIES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          role="radio"
                          aria-checked={field.value === c}
                          onClick={() => field.onChange(c)}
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
              <Label htmlFor="bud-amount">Monto del mes ({CURRENCY_SYMBOL[currency]})</Label>
              <Input
                id="bud-amount"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                className="tabular text-lg"
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={errors.amount ? 'bud-amount-err' : undefined}
                {...register('amount')}
              />
              <FieldError id="bud-amount-err" message={errors.amount?.message} />
            </div>

            <label className="flex min-h-11 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-primary"
                {...register('rollover')}
              />
              <span className="flex flex-col">
                <span className="font-medium">Acumular lo que sobre</span>
                <span className="text-sm text-muted-foreground">
                  Lo que no gastes del mes anterior se suma a este presupuesto.
                </span>
              </span>
            </label>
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

        <Button
          type="submit"
          size="lg"
          disabled={save.isPending || (!budget && options.length === 0)}
        >
          {save.isPending && <LoaderCircle className="animate-spin" aria-hidden />}
          Guardar
        </Button>

        {budget && (
          <Button
            type="button"
            variant="outline"
            className="text-destructive"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 aria-hidden /> Eliminar presupuesto
          </Button>
        )}
      </form>

      {budget && (
        <ConfirmDialog
          open={confirmDelete}
          title="¿Eliminar este presupuesto?"
          description="Solo se elimina el presupuesto de este mes; tus movimientos no cambian."
          confirmLabel="Eliminar"
          destructive
          pending={remove.isPending}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            try {
              await remove.mutateAsync(budget.budget_id)
              navigate(back)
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
