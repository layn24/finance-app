import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useNavigate, useParams, useSearchParams } from 'react-router'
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
import { useAccounts, type Account } from '@/features/accounts/api'
import { useCategories, type Category } from '@/features/categories/api'
import { useTransaction, type TxRow } from '@/features/transactions/api'
import { toLocalDateKey } from '@/lib/dates'
import { CURRENCY_SYMBOL, minorToInput, parseMoneyInput } from '@/lib/money'
import { cn } from '@/lib/utils'
import {
  formatDay,
  FREQ_LABEL,
  nextDate,
  useDeleteRecurring,
  useRecurring,
  useSaveRecurring,
  type RecurrenceFreq,
  type Recurring,
} from './api'

const DAY = /^\d{4}-\d{2}-\d{2}$/
const schema = z
  .object({
    kind: z.enum(['expense', 'income']),
    amount: z.string(),
    accountId: z.string().min(1, 'Elige una cuenta.'),
    categoryId: z.string(),
    merchant: z.string().trim().max(120, 'Máximo 120 caracteres.'),
    frequency: z.enum(['weekly', 'monthly', 'yearly']),
    startDate: z.string().regex(DAY, 'Elige una fecha.'),
    endDate: z.string(),
    autoConfirm: z.boolean(),
    active: z.boolean(),
  })
  .refine((v) => !v.endDate || (DAY.test(v.endDate) && v.endDate >= v.startDate), {
    path: ['endDate'],
    message: 'Debe ser igual o posterior a la fecha de inicio.',
  })
type Values = z.infer<typeof schema>

const FREQS: RecurrenceFreq[] = ['weekly', 'monthly', 'yearly']

export function RecurringFormPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const recurring = useRecurring()
  const categories = useCategories()
  const accounts = useAccounts()
  // "Hacer recurrente" from a movement: prefilled with it.
  const fromTx = useTransaction(id ? undefined : (params.get('desde') ?? undefined))
  const title = id ? 'Editar recurrente' : 'Nuevo recurrente'
  const back = '/ajustes/recurrentes'

  const pending =
    recurring.isPending || categories.isPending || accounts.isPending || fromTx.isLoading
  if (pending)
    return (
      <>
        <PageHeader narrow title={title} back={back} />
        <LoadingBlock />
      </>
    )
  if (recurring.isError || categories.isError || accounts.isError)
    return (
      <>
        <PageHeader narrow title={title} back={back} />
        <ErrorBlock onRetry={() => void recurring.refetch()} />
      </>
    )
  const item = id ? recurring.data.find((r) => r.id === id) : undefined
  if (id && !item)
    return (
      <>
        <PageHeader narrow title={title} back={back} />
        <p className="text-muted-foreground">Este recurrente no existe.</p>
      </>
    )
  return (
    <RecurringForm
      key={id ?? 'new'}
      title={title}
      item={item}
      fromTx={fromTx.data ?? undefined}
      categories={categories.data.filter((c) => !c.archived || c.id === item?.category_id)}
      accounts={accounts.data.filter((a) => !a.archived || a.id === item?.account_id)}
    />
  )
}

function defaults(item: Recurring | undefined, tx: TxRow | undefined, accounts: Account[]): Values {
  const today = toLocalDateKey(new Date())
  if (item)
    return {
      kind: item.kind === 'income' ? 'income' : 'expense',
      amount: minorToInput(item.amount_minor, item.currency),
      accountId: item.account_id,
      categoryId: item.category_id ?? '',
      merchant: item.merchant ?? '',
      frequency: item.frequency,
      // Editing shows the next date: changing it restarts the calendar from there.
      startDate: nextDate(item),
      endDate: item.end_date ?? '',
      autoConfirm: item.auto_confirm,
      active: item.active,
    }
  const usable = tx && tx.kind !== 'transfer' ? tx : undefined
  return {
    kind: usable?.kind === 'income' ? 'income' : 'expense',
    amount: usable ? minorToInput(usable.amount_minor, usable.currency) : '',
    accountId: usable?.account_id ?? (accounts.length === 1 ? (accounts[0]?.id ?? '') : ''),
    categoryId: usable?.category_id ?? '',
    merchant: usable?.merchant ?? '',
    frequency: 'monthly',
    startDate: today,
    endDate: '',
    autoConfirm: false,
    active: true,
  }
}

function RecurringForm({
  title,
  item,
  fromTx,
  categories,
  accounts,
}: {
  title: string
  item?: Recurring
  fromTx?: TxRow
  categories: Category[]
  accounts: Account[]
}) {
  const navigate = useNavigate()
  const save = useSaveRecurring()
  const remove = useDeleteRecurring()
  const [serverError, setServerError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: defaults(item, fromTx, accounts),
  })
  const kind = useWatch({ control, name: 'kind' })
  const accountId = useWatch({ control, name: 'accountId' })
  const startDate = useWatch({ control, name: 'startDate' })
  const account = accounts.find((a) => a.id === accountId)
  const currency = account?.currency ?? 'CRC'
  const kindCategories = categories.filter((c) => c.kind === kind)
  const today = toLocalDateKey(new Date())

  const onSubmit = handleSubmit(async (v) => {
    setServerError(null)
    const amount = parseMoneyInput(v.amount, currency)
    if (amount === null || amount <= 0) {
      setError('amount', { message: 'Escribe un monto mayor que cero.' })
      return
    }
    try {
      await save.mutateAsync({
        id: item?.id,
        input: {
          kind: v.kind,
          amount_minor: amount,
          currency,
          account_id: v.accountId,
          category_id: v.categoryId || null,
          merchant: v.merchant.trim() || null,
          frequency: v.frequency,
          // Same next date and frequency: keep the original calendar. Otherwise the database
          // restarts it from the date shown here (never from the old start: no duplicates).
          start_date:
            item && v.startDate === nextDate(item) && v.frequency === item.frequency
              ? item.start_date
              : v.startDate,
          end_date: v.endDate || null,
          auto_confirm: v.autoConfirm,
          active: v.active,
        },
      })
      navigate('/ajustes/recurrentes')
    } catch {
      setServerError('No se pudo guardar. Revisa tu conexión.')
    }
  })

  return (
    <>
      <PageHeader narrow title={title} back="/ajustes/recurrentes" />
      <form onSubmit={onSubmit} noValidate className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        <Card>
          <CardContent className="flex flex-col gap-4 pt-5">
            <Controller
              control={control}
              name="kind"
              render={({ field }) => (
                <div
                  role="radiogroup"
                  aria-label="Tipo de movimiento"
                  className="grid grid-cols-2 gap-2"
                >
                  {(['expense', 'income'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={field.value === k}
                      onClick={() => {
                        field.onChange(k)
                        setValue('categoryId', '')
                      }}
                      className={cn(
                        'min-h-11 rounded-xl border text-sm font-medium',
                        field.value === k
                          ? 'border-primary bg-accent text-accent-foreground'
                          : 'bg-card text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {k === 'expense' ? 'Gasto' : 'Ingreso'}
                    </button>
                  ))}
                </div>
              )}
            />

            <div className="flex flex-col gap-2">
              <Label htmlFor="rec-amount">Monto ({CURRENCY_SYMBOL[currency]})</Label>
              <Input
                id="rec-amount"
                inputMode="decimal"
                autoComplete="off"
                className="tabular text-lg"
                aria-invalid={Boolean(errors.amount)}
                aria-describedby="rec-amount-err"
                {...register('amount')}
              />
              <FieldError id="rec-amount-err" message={errors.amount?.message} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="rec-account">Cuenta</Label>
              <Select
                id="rec-account"
                aria-invalid={Boolean(errors.accountId)}
                aria-describedby="rec-account-err"
                {...register('accountId')}
              >
                <option value="">Elige una cuenta</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.currency})
                  </option>
                ))}
              </Select>
              <FieldError id="rec-account-err" message={errors.accountId?.message} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="rec-category">Categoría</Label>
              <Select id="rec-category" {...register('categoryId')}>
                <option value="">Sin categoría</option>
                {kindCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="rec-merchant">Descripción (opcional)</Label>
              <Input
                id="rec-merchant"
                autoComplete="off"
                placeholder={kind === 'income' ? 'Ej. Salario' : 'Ej. Alquiler'}
                aria-invalid={Boolean(errors.merchant)}
                {...register('merchant')}
              />
              <FieldError id="rec-merchant-err" message={errors.merchant?.message} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-4 pt-5">
            <Controller
              control={control}
              name="frequency"
              render={({ field }) => (
                <div className="flex flex-col gap-2">
                  <p id="rec-freq-label" className="text-sm font-medium">
                    Se repite
                  </p>
                  <div
                    role="radiogroup"
                    aria-labelledby="rec-freq-label"
                    className="grid grid-cols-3 gap-2"
                  >
                    {FREQS.map((f) => (
                      <button
                        key={f}
                        type="button"
                        role="radio"
                        aria-checked={field.value === f}
                        onClick={() => field.onChange(f)}
                        className={cn(
                          'min-h-11 rounded-xl border px-2 text-sm font-medium',
                          field.value === f
                            ? 'border-primary bg-accent text-accent-foreground'
                            : 'bg-card text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {FREQ_LABEL[f]}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            />

            <div className="flex flex-col gap-2">
              <Label htmlFor="rec-start">{item ? 'Próxima fecha' : 'Primera fecha'}</Label>
              <Input
                id="rec-start"
                type="date"
                aria-invalid={Boolean(errors.startDate)}
                aria-describedby="rec-start-hint rec-start-err"
                {...register('startDate')}
              />
              <p id="rec-start-hint" className="text-sm text-muted-foreground">
                {startDate && startDate <= today
                  ? 'Hoy o antes: se registra al guardar (también las fechas pasadas).'
                  : 'Las siguientes fechas se calculan desde esta (un 31 pasa al último día de los meses cortos).'}
              </p>
              <FieldError id="rec-start-err" message={errors.startDate?.message} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="rec-end">Termina (opcional)</Label>
              <Input
                id="rec-end"
                type="date"
                aria-invalid={Boolean(errors.endDate)}
                aria-describedby="rec-end-err"
                {...register('endDate')}
              />
              <FieldError id="rec-end-err" message={errors.endDate?.message} />
            </div>

            <label className="flex min-h-11 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-primary"
                {...register('autoConfirm')}
              />
              <span className="flex flex-col">
                <span className="font-medium">Registrar automáticamente</span>
                <span className="text-sm text-muted-foreground">
                  Para montos fijos. Si varía (luz, agua), déjalo sin marcar: quedará en «Por
                  revisar» para que ajustes el monto y lo confirmes.
                </span>
              </span>
            </label>

            {item && (
              <label className="flex min-h-11 cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-0.5 size-5 shrink-0 accent-primary"
                  {...register('active')}
                />
                <span className="flex flex-col">
                  <span className="font-medium">Activo</span>
                  <span className="text-sm text-muted-foreground">
                    Desmárcalo para pausarlo sin perderlo.
                    {item.occurrences > 0 &&
                      ` Ya registró ${item.occurrences} ${item.occurrences === 1 ? 'vez' : 'veces'}; empezó el ${formatDay(item.start_date)}.`}
                  </span>
                </span>
              </label>
            )}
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
        {item && (
          <Button
            type="button"
            variant="outline"
            className="text-destructive"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 aria-hidden /> Eliminar recurrente
          </Button>
        )}
      </form>
      {item && (
        <ConfirmDialog
          open={confirmDelete}
          title="¿Eliminar este recurrente?"
          description="Ya no se registrará. Los movimientos que ya creó se quedan."
          confirmLabel="Eliminar"
          destructive
          pending={remove.isPending}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            try {
              await remove.mutateAsync(item.id)
              navigate('/ajustes/recurrentes')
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
