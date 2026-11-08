import { zodResolver } from '@hookform/resolvers/zod'
import { Calculator, ChevronDown, LoaderCircle, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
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
import { toLocalDateKey } from '@/lib/dates'
import {
  CURRENCIES,
  CURRENCY_SYMBOL,
  formatMoney,
  minorToInput,
  parseMoneyInput,
} from '@/lib/money'
import { cn } from '@/lib/utils'
import { frenchInstallment } from './amortization'
import {
  directionParam,
  parseRate,
  useDeleteLoan,
  useLoans,
  useSaveLoan,
  type LoanBalance,
  type LoanDirection,
} from './api'

const intOrNull = (s: string) => (s.trim() === '' ? null : Number(s))

const schema = z
  .object({
    direction: z.enum(['borrowed', 'lent']),
    counterparty: z.string().trim().min(1, 'Ingresa un nombre.').max(80, 'Máximo 80 caracteres.'),
    currency: z.enum(CURRENCIES),
    principal: z.string(),
    rate: z.string(),
    term: z.string(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida.'),
    paymentDay: z.string(),
    installment: z.string(),
    dueDate: z.string(),
    status: z.enum(['active', 'paid', 'cancelled']),
    note: z.string().max(500, 'Máximo 500 caracteres.'),
  })
  .superRefine((v, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message })
    const principal = parseMoneyInput(v.principal, v.currency)
    if (principal === null || principal <= 0) issue('principal', 'Ingresa un monto mayor que cero.')
    const rate = parseRate(v.rate)
    if (rate === null || rate < 0 || rate > 100000) issue('rate', 'Tasa no válida (0 a 1000 %).')
    const term = intOrNull(v.term)
    if (term !== null && (!Number.isInteger(term) || term < 1 || term > 600))
      issue('term', 'Entre 1 y 600 meses.')
    const day = intOrNull(v.paymentDay)
    if (day !== null && (!Number.isInteger(day) || day < 1 || day > 28))
      issue('paymentDay', 'Entre 1 y 28.')
    if (v.dueDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.dueDate)) issue('dueDate', 'Fecha no válida.')
      else if (v.dueDate < v.startDate)
        issue('dueDate', 'No puede ser anterior a la fecha del préstamo.')
    }
    if (v.installment.trim() !== '') {
      const inst = parseMoneyInput(v.installment, v.currency)
      if (inst === null || inst <= 0) issue('installment', 'Monto no válido.')
    }
  })
type Values = z.infer<typeof schema>

export function LoanFormPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const loans = useLoans()
  const title = id ? 'Editar préstamo' : 'Nuevo préstamo'
  const defaultDirection: LoanDirection = params.get('tipo') === 'me-deben' ? 'lent' : 'borrowed'

  if (id && loans.isPending)
    return (
      <>
        <PageHeader narrow title={title} back={`/prestamos/${id}`} />
        <LoadingBlock />
      </>
    )
  if (id && loans.isError)
    return (
      <>
        <PageHeader narrow title={title} back={`/prestamos/${id}`} />
        <ErrorBlock onRetry={() => void loans.refetch()} />
      </>
    )
  const loan = id ? loans.data?.find((l) => l.loan_id === id) : undefined
  if (id && !loan)
    return (
      <>
        <PageHeader narrow title={title} back="/prestamos" />
        <p className="text-muted-foreground">El préstamo no existe.</p>
      </>
    )
  return (
    <LoanForm key={id ?? 'new'} title={title} loan={loan} defaultDirection={defaultDirection} />
  )
}

function LoanForm({
  title,
  loan,
  defaultDirection,
}: {
  title: string
  loan?: LoanBalance
  defaultDirection: LoanDirection
}) {
  const navigate = useNavigate()
  const save = useSaveLoan()
  const remove = useDeleteLoan()
  const [serverError, setServerError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const back = loan
    ? `/prestamos/${loan.loan_id}`
    : `/prestamos?tipo=${directionParam(defaultDirection)}`

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: loan
      ? {
          direction: loan.direction,
          counterparty: loan.counterparty,
          currency: loan.currency,
          principal: minorToInput(loan.principal_minor, loan.currency),
          rate: loan.annual_rate_bps ? minorToInput(loan.annual_rate_bps, 'CRC') : '',
          term: loan.term_months ? String(loan.term_months) : '',
          startDate: loan.start_date,
          paymentDay: loan.payment_day ? String(loan.payment_day) : '',
          installment: loan.installment_minor
            ? minorToInput(loan.installment_minor, loan.currency)
            : '',
          dueDate: loan.due_date ?? '',
          status: loan.status,
          note: loan.note ?? '',
        }
      : {
          direction: defaultDirection,
          counterparty: '',
          currency: 'CRC',
          principal: '',
          rate: '',
          term: '',
          startDate: toLocalDateKey(new Date()),
          paymentDay: '',
          installment: '',
          dueDate: '',
          status: 'active',
          note: '',
        },
  })

  const [direction, currency, principalText, rateText, termText, startDate] = useWatch({
    control,
    name: ['direction', 'currency', 'principal', 'rate', 'term', 'startDate'],
  })
  // Interest and installments: open for bank loans, folded for money lent to people.
  const detailsOpen = loan
    ? Boolean(
        loan.annual_rate_bps || loan.term_months || loan.payment_day || loan.installment_minor,
      )
    : direction === 'borrowed'
  const principal = parseMoneyInput(principalText, currency)
  const rate = parseRate(rateText)
  const term = intOrNull(termText)
  const computed =
    principal &&
    principal > 0 &&
    rate !== null &&
    rate >= 0 &&
    rate <= 100000 &&
    term &&
    term >= 1 &&
    term <= 600
      ? frenchInstallment(principal, rate, term)
      : null

  const onSubmit = handleSubmit(async (v) => {
    const principalMinor = parseMoneyInput(v.principal, v.currency)
    const rateBps = parseRate(v.rate)
    if (principalMinor === null || rateBps === null) return
    setServerError(null)
    try {
      const id = await save.mutateAsync({
        id: loan?.loan_id,
        input: {
          direction: v.direction,
          counterparty: v.counterparty.trim(),
          currency: v.currency,
          principal_minor: principalMinor,
          annual_rate_bps: rateBps,
          term_months: intOrNull(v.term),
          start_date: v.startDate,
          payment_day: intOrNull(v.paymentDay),
          installment_minor:
            v.installment.trim() === '' ? null : parseMoneyInput(v.installment, v.currency),
          due_date: v.dueDate || null,
          status: v.status,
          note: v.note.trim() || null,
        },
      })
      navigate(`/prestamos/${id}`)
    } catch (e) {
      setServerError(
        (e as { code?: string } | null)?.code === '23514'
          ? 'El monto no puede ser menor que el capital que ya se pagó.'
          : 'No se pudo guardar. Revisa tu conexión.',
      )
    }
  })

  const field = (
    id: string,
    label: string,
    error: string | undefined,
    input: ReactNode,
    hint?: string,
  ) => (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {input}
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      <FieldError id={`${id}-err`} message={error} />
    </div>
  )

  return (
    <>
      <PageHeader narrow title={title} back={back} />
      <form onSubmit={onSubmit} noValidate className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        <Card>
          <CardContent className="flex flex-col gap-4 pt-5">
            {!loan && (
              <Controller
                control={control}
                name="direction"
                render={({ field: f }) => (
                  <div
                    role="radiogroup"
                    aria-label="Tipo de préstamo"
                    className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1"
                  >
                    {(
                      [
                        ['borrowed', 'Debo'],
                        ['lent', 'Me deben'],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={f.value === value}
                        onClick={() => f.onChange(value)}
                        className={cn(
                          'min-h-11 rounded-lg text-sm font-medium',
                          f.value === value
                            ? 'bg-card text-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              />
            )}

            {field(
              'loan-counterparty',
              direction === 'borrowed' ? 'Banco o persona a quien le debes' : '¿Quién te debe?',
              errors.counterparty?.message,
              <Input
                id="loan-counterparty"
                autoComplete="off"
                placeholder={direction === 'borrowed' ? 'Ej. Banco Nacional' : 'Ej. Juan'}
                aria-invalid={Boolean(errors.counterparty)}
                {...register('counterparty')}
              />,
            )}

            {!loan && (
              <Controller
                control={control}
                name="currency"
                render={({ field: f }) => (
                  <div role="radiogroup" aria-label="Moneda" className="grid grid-cols-2 gap-2">
                    {CURRENCIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        role="radio"
                        aria-checked={f.value === c}
                        onClick={() => f.onChange(c)}
                        className={cn(
                          'min-h-11 rounded-xl border text-sm font-medium',
                          f.value === c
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
            )}

            {field(
              'loan-principal',
              `Monto prestado (${CURRENCY_SYMBOL[currency]})`,
              errors.principal?.message,
              <Input
                id="loan-principal"
                inputMode="decimal"
                autoComplete="off"
                className="tabular text-lg"
                aria-invalid={Boolean(errors.principal)}
                {...register('principal')}
              />,
            )}

            {field(
              'loan-start',
              direction === 'lent' ? 'Fecha en que lo prestaste' : 'Fecha del préstamo',
              errors.startDate?.message,
              <Input
                id="loan-start"
                type="date"
                aria-invalid={Boolean(errors.startDate)}
                {...register('startDate')}
              />,
            )}

            {field(
              'loan-due',
              direction === 'lent'
                ? '¿Para cuándo te lo devuelven? (opcional)'
                : 'Fecha límite de pago (opcional)',
              errors.dueDate?.message,
              <Input
                id="loan-due"
                type="date"
                min={startDate}
                aria-invalid={Boolean(errors.dueDate)}
                {...register('dueDate')}
              />,
              direction === 'lent' ? 'Te avisamos en la lista si ya pasó la fecha.' : undefined,
            )}

            <details key={direction} open={detailsOpen} className="group rounded-xl border">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 font-medium [&::-webkit-details-marker]:hidden">
                Intereses y cuotas (opcional)
                <ChevronDown
                  className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <div className="flex flex-col gap-4 px-3 pt-1 pb-3">
                <div className="grid grid-cols-2 gap-3">
                  {field(
                    'loan-rate',
                    'Tasa anual (%)',
                    errors.rate?.message,
                    <Input
                      id="loan-rate"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0"
                      className="tabular"
                      aria-invalid={Boolean(errors.rate)}
                      {...register('rate')}
                    />,
                  )}
                  {field(
                    'loan-term',
                    'Plazo (meses)',
                    errors.term?.message,
                    <Input
                      id="loan-term"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="Opcional"
                      className="tabular"
                      aria-invalid={Boolean(errors.term)}
                      {...register('term')}
                    />,
                  )}
                </div>

                {field(
                  'loan-day',
                  'Día de pago',
                  errors.paymentDay?.message,
                  <Input
                    id="loan-day"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="1–28"
                    className="tabular"
                    aria-invalid={Boolean(errors.paymentDay)}
                    {...register('paymentDay')}
                  />,
                )}
                {field(
                  'loan-installment',
                  `Cuota mensual (${CURRENCY_SYMBOL[currency]})`,
                  errors.installment?.message,
                  <Input
                    id="loan-installment"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder={computed !== null ? minorToInput(computed, currency) : 'Opcional'}
                    className="tabular"
                    aria-invalid={Boolean(errors.installment)}
                    aria-describedby="loan-installment-hint"
                    {...register('installment')}
                  />,
                  'Déjala vacía para usar la calculada, o escribe la que cobra tu banco (puede incluir seguros).',
                )}
                {computed !== null && (
                  <div className="-mt-2 flex items-center gap-2 rounded-xl bg-secondary py-1 pr-1 pl-3 text-sm">
                    <span className="flex flex-1 items-start gap-1.5">
                      <Calculator
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                      Cuota calculada (sistema francés):{' '}
                      <strong className="tabular">{formatMoney(computed, currency)}</strong>
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setValue('installment', minorToInput(computed, currency))}
                    >
                      Usar
                    </Button>
                  </div>
                )}
              </div>
            </details>

            {loan &&
              field(
                'loan-status',
                'Estado',
                undefined,
                <Select id="loan-status" {...register('status')}>
                  <option value="active">Activo</option>
                  <option value="paid">Pagado</option>
                  <option value="cancelled">Cancelado</option>
                </Select>,
              )}

            {field(
              'loan-note',
              'Nota (opcional)',
              errors.note?.message,
              <textarea
                id="loan-note"
                rows={2}
                maxLength={500}
                className="min-h-11 w-full rounded-xl border bg-card px-3 py-2 text-base shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                {...register('note')}
              />,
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

        {loan && (
          <Button
            type="button"
            variant="outline"
            className="text-destructive"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 aria-hidden /> Eliminar préstamo
          </Button>
        )}
      </form>

      {loan && (
        <ConfirmDialog
          open={confirmDelete}
          title="¿Eliminar este préstamo?"
          description="Se borran también sus pagos. Los movimientos vinculados se conservan, pero sin el vínculo."
          confirmLabel="Eliminar"
          destructive
          pending={remove.isPending}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            try {
              await remove.mutateAsync(loan.loan_id)
              navigate(`/prestamos?tipo=${directionParam(loan.direction)}`)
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
