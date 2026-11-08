import { CalendarClock, CircleCheck, Link2, LoaderCircle, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useParams } from 'react-router'

import { PageHeader } from '@/app/pages/PageHeader'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { useAccounts } from '@/features/accounts/api'
import { useCategories } from '@/features/categories/api'
import { formatDate, toLocalDateKey } from '@/lib/dates'
import {
  CURRENCY_SYMBOL,
  formatMoney,
  minorToInput,
  parseMoneyInput,
  type Currency,
} from '@/lib/money'
import { cn } from '@/lib/utils'
import { amortizationSchedule, suggestSplit } from './amortization'
import {
  directionParam,
  effectiveInstallment,
  LOAN_STATE_LABEL,
  loanState,
  nextDueDate,
  nextDueLabel,
  useDeletePayment,
  useLoanPayments,
  useLoans,
  useRecordPayment,
  useUpdatePayment,
  type LoanBalance,
  type LoanPayment,
} from './api'

const fmtDay = (day: string) => formatDate(`${day}T12:00:00Z`)

export function LoanDetailPage() {
  const { id } = useParams()
  const loans = useLoans()
  const payments = useLoanPayments(id)
  // null = closed; {} = new payment; { payment } = editing that payment.
  const [form, setForm] = useState<{ payment?: LoanPayment } | null>(null)

  if (loans.isPending)
    return (
      <>
        <PageHeader title="Préstamo" back="/prestamos" />
        <LoadingBlock />
      </>
    )
  if (loans.isError)
    return (
      <>
        <PageHeader title="Préstamo" back="/prestamos" />
        <ErrorBlock onRetry={() => void loans.refetch()} />
      </>
    )
  const loan = loans.data.find((l) => l.loan_id === id)
  if (!loan)
    return (
      <>
        <PageHeader title="Préstamo" back="/prestamos" />
        <p className="text-muted-foreground">El préstamo no existe.</p>
      </>
    )

  const state = loanState(loan)
  const outstanding = loan.outstanding_minor ?? 0
  const installment = effectiveInstallment(loan)
  const next = state === 'active' ? nextDueDate(loan) : null
  const today = toLocalDateKey(new Date())
  const paidPct =
    loan.principal_minor > 0
      ? Math.floor(((loan.paid_principal_minor ?? 0) * 100) / loan.principal_minor)
      : 0

  return (
    <>
      <PageHeader
        title={loan.counterparty}
        back={`/prestamos?tipo=${directionParam(loan.direction)}`}
        actions={
          <Button asChild variant="outline">
            <Link to={`/prestamos/${loan.loan_id}/editar`}>
              <Pencil aria-hidden /> Editar
            </Link>
          </Button>
        }
      />
      <div className="flex max-w-lg flex-col gap-4 lg:grid lg:max-w-none lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4 lg:sticky lg:top-4">
          <Card>
            <CardContent className="flex flex-col gap-3 pt-5">
              <p className="text-sm text-muted-foreground">
                {loan.direction === 'borrowed' ? 'Debes' : 'Te deben'} · {LOAN_STATE_LABEL[state]}
              </p>
              <p
                className={cn(
                  'numeral text-3xl font-extrabold',
                  state === 'active' &&
                    (loan.direction === 'borrowed' ? 'text-expense' : 'text-income'),
                )}
              >
                {formatMoney(outstanding, loan.currency)}
              </p>
              <div
                role="progressbar"
                aria-label="Capital pagado"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(paidPct, 100)}
                aria-valuetext={`${paidPct} % pagado`}
                className="h-3 w-full overflow-hidden rounded-full bg-secondary"
              >
                <div
                  className={cn(
                    'h-full rounded-full',
                    state === 'paid' ? 'bg-income' : 'bg-foreground',
                  )}
                  style={{ width: `${Math.min(paidPct, 100)}%` }}
                />
              </div>
              {state === 'paid' ? (
                <p className="flex items-center gap-1.5 text-sm font-medium text-income">
                  <CircleCheck className="size-4" aria-hidden /> ¡Préstamo pagado!
                </p>
              ) : next ? (
                <p
                  className={cn(
                    'flex items-start gap-1.5 text-sm',
                    next.date < today ? 'font-medium text-amber-700 dark:text-amber-400' : '',
                  )}
                >
                  <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {nextDueLabel(next, loan.direction, next.date < today)}
                  {fmtDay(next.date)}
                </p>
              ) : null}
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t pt-3 text-sm">
                <dt className="text-muted-foreground">
                  {loan.direction === 'lent' ? 'Lo prestaste el' : 'Fecha del préstamo'}
                </dt>
                <dd className="text-right">{fmtDay(loan.start_date)}</dd>
                {loan.due_date && (
                  <>
                    <dt className="text-muted-foreground">
                      {loan.direction === 'lent' ? 'Te lo devuelven el' : 'Fecha límite'}
                    </dt>
                    <dd className="text-right">{fmtDay(loan.due_date)}</dd>
                  </>
                )}
                <dt className="text-muted-foreground">Monto prestado</dt>
                <dd className="tabular text-right">
                  {formatMoney(loan.principal_minor, loan.currency)}
                </dd>
                <dt className="text-muted-foreground">
                  {loan.direction === 'lent' ? 'Ya te devolvieron' : 'Capital pagado'}
                </dt>
                <dd className="tabular text-right">
                  {formatMoney(loan.paid_principal_minor ?? 0, loan.currency)} ({paidPct} %)
                </dd>
                {(loan.annual_rate_bps > 0 || (loan.paid_interest_minor ?? 0) > 0) && (
                  <>
                    <dt className="text-muted-foreground">Intereses pagados</dt>
                    <dd className="tabular text-right">
                      {formatMoney(loan.paid_interest_minor ?? 0, loan.currency)}
                    </dd>
                    <dt className="text-muted-foreground">Tasa anual</dt>
                    <dd className="tabular text-right">
                      {minorToInput(loan.annual_rate_bps, 'CRC')} %
                    </dd>
                  </>
                )}
                {loan.term_months && (
                  <>
                    <dt className="text-muted-foreground">Plazo</dt>
                    <dd className="text-right">{loan.term_months} meses</dd>
                  </>
                )}
                {installment !== null && (
                  <>
                    <dt className="text-muted-foreground">Cuota</dt>
                    <dd className="tabular text-right">
                      {formatMoney(installment, loan.currency)}
                    </dd>
                  </>
                )}
              </dl>
              {loan.note && <p className="text-sm text-muted-foreground">{loan.note}</p>}
            </CardContent>
          </Card>

          {form ? (
            <PaymentForm
              key={form.payment?.id ?? 'new'}
              loan={loan}
              today={today}
              payment={form.payment}
              onDone={() => setForm(null)}
            />
          ) : state === 'active' ? (
            <Button size="lg" onClick={() => setForm({})}>
              <Plus aria-hidden />{' '}
              {loan.direction === 'lent' ? 'Registrar devolución' : 'Registrar pago'}
            </Button>
          ) : null}
        </div>

        <section aria-labelledby="payments-title" className="flex flex-col gap-2">
          <h2 id="payments-title" className="px-1 text-sm font-medium text-muted-foreground">
            Pagos
          </h2>
          {payments.isPending ? (
            <LoadingBlock />
          ) : payments.isError ? (
            <ErrorBlock onRetry={() => void payments.refetch()} />
          ) : payments.data.length === 0 ? (
            <Card className="p-4 text-sm text-muted-foreground">Aún no hay pagos.</Card>
          ) : (
            <PaymentList
              payments={payments.data}
              currency={loan.currency}
              onEdit={(payment) => setForm({ payment })}
            />
          )}
        </section>

        {loan.term_months && (
          <div className="lg:col-span-2">
            <AmortizationTable loan={loan} installment={installment} />
          </div>
        )}
      </div>
    </>
  )
}

interface PaymentValues {
  date: string
  total: string
  interest: string
  fees: string
  note: string
  link: boolean
  accountId: string
  categoryId: string
}

interface PaymentFormProps {
  loan: LoanBalance
  today: string
  /** When set, the form edits this payment instead of registering a new one. */
  payment?: LoanPayment
  onDone: () => void
}

function PaymentForm({ loan, today, payment, onDone }: PaymentFormProps) {
  const record = useRecordPayment()
  const update = useUpdatePayment()
  const editing = payment !== undefined
  const cardRef = useRef<HTMLDivElement>(null)
  const accounts = useAccounts()
  const categories = useCategories()
  const [error, setError] = useState<string | null>(null)
  // Editing keeps the recorded interest; a new payment follows the suggestion.
  const [interestTouched, setInterestTouched] = useState(editing)

  // What is owed for this payment: when editing, its own principal counts as still owed.
  const outstanding = (loan.outstanding_minor ?? 0) + (payment?.principal_minor ?? 0)
  const currency = loan.currency
  const lent = loan.direction === 'lent'
  const hasInterest = loan.annual_rate_bps > 0
  const installment = effectiveInstallment(loan)
  const firstSplit = suggestSplit(installment ?? outstanding, outstanding, loan.annual_rate_bps)
  // With installments, suggest the next one; without them (e.g. money lent to a person) start
  // empty because repayments are usually partial ("Todo" fills the full balance).
  const defaultTotal = installment !== null ? firstSplit.principal + firstSplit.interest : null
  const linkAccounts = (accounts.data ?? []).filter((a) => a.currency === currency && !a.archived)
  const linkCategories = (categories.data ?? []).filter(
    (c) => c.kind === (loan.direction === 'borrowed' ? 'expense' : 'income') && !c.archived,
  )

  const defaults = (): PaymentValues =>
    payment
      ? {
          date: payment.paid_at,
          total: minorToInput(
            payment.principal_minor + payment.interest_minor + payment.fees_minor,
            currency,
          ),
          interest: minorToInput(payment.interest_minor, currency),
          fees: payment.fees_minor ? minorToInput(payment.fees_minor, currency) : '',
          note: payment.note ?? '',
          link: false,
          accountId: '',
          categoryId: '',
        }
      : {
          date: today,
          total: defaultTotal !== null ? minorToInput(defaultTotal, currency) : '',
          interest: minorToInput(firstSplit.interest, currency),
          fees: '',
          note: '',
          // Lent money coming back is not income of the month: not linked by default.
          link: !lent && linkAccounts.length > 0,
          accountId: linkAccounts[0]?.id ?? '',
          categoryId: '',
        }
  const { register, handleSubmit, control, setValue, getValues, getFieldState } =
    useForm<PaymentValues>({
      defaultValues: defaults(),
    })

  // Accounts may arrive after the form opens: pick the link defaults then, unless touched.
  useEffect(() => {
    if (editing || !accounts.data || getFieldState('link').isDirty) return
    const usable = accounts.data.filter((a) => a.currency === currency && !a.archived)
    setValue('link', !lent && usable.length > 0)
    if (!getValues('accountId')) setValue('accountId', usable[0]?.id ?? '')
  }, [accounts.data, editing, currency, lent, getFieldState, getValues, setValue])

  // Bring the form into view when it opens (it appears below the summary card).
  useEffect(() => {
    cardRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' })
  }, [])
  const [totalText, interestText, feesText, link] = useWatch({
    control,
    name: ['total', 'interest', 'fees', 'link'],
  })
  const total = parseMoneyInput(totalText, currency)
  const fees = feesText.trim() === '' ? 0 : parseMoneyInput(feesText, currency)
  const interest = interestText.trim() === '' ? 0 : parseMoneyInput(interestText, currency)
  const principal =
    total !== null && fees !== null && interest !== null ? total - interest - fees : null

  // Keep the suggested interest in sync with the amount until the user edits it.
  useEffect(() => {
    if (interestTouched || total === null || fees === null) return
    const split = suggestSplit(total, outstanding, loan.annual_rate_bps, fees)
    setValue('interest', minorToInput(split.interest, currency))
  }, [interestTouched, total, fees, outstanding, loan.annual_rate_bps, currency, setValue])

  const onSubmit = handleSubmit(async (v) => {
    setError(null)
    if (total === null || total <= 0) return setError('Ingresa el monto pagado.')
    if (interest === null || interest < 0) return setError('Interés no válido.')
    if (fees === null || fees < 0) return setError('Cargos no válidos.')
    if (principal === null || principal < 0)
      return setError('El interés y los cargos no pueden superar el monto pagado.')
    if (principal > outstanding)
      return setError(
        `El capital no puede superar el saldo pendiente (${formatMoney(outstanding, currency)}).`,
      )
    if (v.date > today) return setError('La fecha no puede ser futura.')
    if (!editing && v.link && !v.accountId) return setError('Elige la cuenta del movimiento.')
    try {
      if (payment) {
        await update.mutateAsync({
          p_payment_id: payment.id,
          p_paid_at: v.date,
          p_principal_minor: principal,
          p_interest_minor: interest,
          p_fees_minor: fees,
          p_note: v.note.trim() || undefined,
        })
        return onDone()
      }
      await record.mutateAsync({
        p_loan_id: loan.loan_id,
        p_paid_at: v.date,
        p_principal_minor: principal,
        p_interest_minor: interest,
        p_fees_minor: fees,
        p_note: v.note.trim() || undefined,
        p_account_id: v.link ? v.accountId : undefined,
        p_category_id: v.link && v.categoryId ? v.categoryId : undefined,
      })
      onDone()
    } catch (e) {
      setError(
        (e as { code?: string } | null)?.code === '23514'
          ? 'El capital supera el saldo pendiente.'
          : 'No se pudo guardar. Revisa tu conexión.',
      )
    }
  })

  const title = editing
    ? lent
      ? 'Editar devolución'
      : 'Editar pago'
    : lent
      ? 'Registrar devolución'
      : 'Registrar pago'
  const linked = (payment?.transactions?.length ?? 0) > 0
  return (
    <Card ref={cardRef} className="scroll-mt-4">
      <form onSubmit={onSubmit} noValidate aria-label={title}>
        <CardContent className="flex flex-col gap-4 pt-5">
          <h2 className="font-semibold">{title}</h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 flex flex-col gap-2">
              <Label htmlFor="pay-total">
                {lent ? 'Monto devuelto' : 'Monto pagado'} ({CURRENCY_SYMBOL[currency]})
              </Label>
              <Input
                id="pay-total"
                inputMode="decimal"
                autoComplete="off"
                className="tabular text-lg"
                {...register('total')}
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="self-start"
                onClick={() => {
                  const split = suggestSplit(outstanding, outstanding, loan.annual_rate_bps)
                  setValue('total', minorToInput(outstanding + split.interest, currency))
                }}
              >
                Todo ({formatMoney(outstanding, currency)})
              </Button>
            </div>
            <div className={cn('flex flex-col gap-2', !hasInterest && 'col-span-2')}>
              <Label htmlFor="pay-date">Fecha</Label>
              <Input id="pay-date" type="date" max={today} {...register('date')} />
            </div>
            {hasInterest && (
              <>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="pay-interest">Interés</Label>
                  <Input
                    id="pay-interest"
                    inputMode="decimal"
                    autoComplete="off"
                    className="tabular"
                    {...register('interest', {
                      onChange: () => setInterestTouched(true),
                    })}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="pay-fees">Cargos / seguros</Label>
                  <Input
                    id="pay-fees"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0"
                    className="tabular"
                    {...register('fees')}
                  />
                </div>
              </>
            )}
          </div>
          <p className="tabular rounded-xl bg-secondary px-3 py-2 text-sm">
            {hasInterest && (
              <>
                Abono a capital:{' '}
                <strong>
                  {principal !== null && principal >= 0 ? formatMoney(principal, currency) : '—'}
                </strong>
                {' · '}
              </>
            )}
            {lent ? 'Te quedarán debiendo' : 'Saldo después del pago'}:{' '}
            <strong>
              {principal !== null && principal >= 0 && principal <= outstanding
                ? formatMoney(outstanding - principal, currency)
                : '—'}
            </strong>
          </p>

          <div className="flex flex-col gap-2">
            <Label htmlFor="pay-note">Nota (opcional)</Label>
            <Input id="pay-note" maxLength={200} autoComplete="off" {...register('note')} />
          </div>

          {editing && linked && (
            <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
              <Link2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              El movimiento vinculado se actualiza con el nuevo monto y fecha.
            </p>
          )}
          {!editing && (
            <label className="flex min-h-11 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-primary"
                {...register('link')}
              />
              <span className="flex flex-col">
                <span className="font-medium">
                  Registrar también como {loan.direction === 'borrowed' ? 'gasto' : 'ingreso'}
                </span>
                <span className="text-sm text-muted-foreground">
                  {lent
                    ? 'Normalmente no hace falta: es tu propio dinero que vuelve, no un ingreso.'
                    : 'Crea el movimiento en la cuenta elegida (cuenta en su saldo y presupuesto).'}
                </span>
              </span>
            </label>
          )}
          {!editing &&
            link &&
            (linkAccounts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No tienes cuentas en {currency === 'CRC' ? 'colones' : 'dólares'} para vincular.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="pay-account">Cuenta</Label>
                  <Select id="pay-account" {...register('accountId')}>
                    {linkAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="pay-category">Categoría</Label>
                  <Select id="pay-category" {...register('categoryId')}>
                    <option value="">Sin categoría</option>
                    {linkCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            ))}

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="ghost" onClick={onDone}>
              Cancelar
            </Button>
            <Button type="submit" disabled={record.isPending || update.isPending}>
              {(record.isPending || update.isPending) && (
                <LoaderCircle className="animate-spin" aria-hidden />
              )}
              Guardar
            </Button>
          </div>
        </CardContent>
      </form>
    </Card>
  )
}

function PaymentList({
  payments,
  currency,
  onEdit,
}: {
  payments: LoanPayment[]
  currency: Currency
  onEdit: (payment: LoanPayment) => void
}) {
  const remove = useDeletePayment()
  const [toDelete, setToDelete] = useState<LoanPayment | null>(null)
  const [error, setError] = useState<string | null>(null)

  return (
    <>
      {error && (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <Card className="divide-y overflow-hidden">
        {payments.map((p) => {
          const total = p.principal_minor + p.interest_minor + p.fees_minor
          const linked = (p.transactions?.length ?? 0) > 0
          return (
            <div key={p.id} className="flex items-center gap-3 py-2 pr-1 pl-4">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="tabular font-medium">{formatMoney(total, currency)}</span>
                <span className="tabular text-sm text-muted-foreground">
                  {fmtDay(p.paid_at)}
                  {(p.interest_minor > 0 || p.fees_minor > 0) && (
                    <>
                      {' · '}capital {formatMoney(p.principal_minor, currency)} · interés{' '}
                      {formatMoney(p.interest_minor, currency)}
                      {p.fees_minor > 0 && ` · cargos ${formatMoney(p.fees_minor, currency)}`}
                    </>
                  )}
                </span>
                {(linked || p.note) && (
                  <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    {linked && (
                      <span className="inline-flex items-center gap-1 text-foreground">
                        <Link2 className="size-4" aria-hidden /> Movimiento vinculado
                      </span>
                    )}
                    {p.note}
                  </span>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Editar pago del ${fmtDay(p.paid_at)}`}
                onClick={() => {
                  setError(null)
                  onEdit(p)
                }}
              >
                <Pencil className="text-muted-foreground" aria-hidden />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Eliminar pago del ${fmtDay(p.paid_at)}`}
                onClick={() => {
                  setError(null)
                  setToDelete(p)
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
        title="¿Eliminar este pago?"
        description={
          toDelete && (toDelete.transactions?.length ?? 0) > 0
            ? 'También se elimina el movimiento vinculado. El saldo pendiente vuelve a subir.'
            : 'El saldo pendiente vuelve a subir. Esta acción no se puede deshacer.'
        }
        confirmLabel="Eliminar"
        destructive
        pending={remove.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return
          try {
            await remove.mutateAsync(toDelete.id)
          } catch {
            setError('No se pudo eliminar. Revisa tu conexión.')
          }
          setToDelete(null)
        }}
      />
    </>
  )
}

function AmortizationTable({
  loan,
  installment,
}: {
  loan: LoanBalance
  installment: number | null
}) {
  if (!loan.term_months) return null
  const rows = amortizationSchedule({
    principalMinor: loan.principal_minor,
    annualRateBps: loan.annual_rate_bps,
    months: loan.term_months,
    startDate: loan.start_date,
    paymentDay: loan.payment_day,
    installmentMinor: installment,
  })
  const paid = loan.payments_count ?? 0
  const money = (n: number) => formatMoney(n, loan.currency)

  return (
    <details className="rounded-[18px] border bg-card">
      <summary className="flex min-h-12 cursor-pointer items-center px-4 font-medium">
        Tabla de amortización ({rows.length} cuotas)
      </summary>
      {rows.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-muted-foreground">
          La cuota no alcanza para cubrir los intereses: revisa la cuota o la tasa.
        </p>
      ) : (
        <div className="overflow-x-auto px-2 pb-3">
          <table className="tabular w-full min-w-[34rem] text-sm">
            <caption className="sr-only">
              Cuotas del préstamo: fecha, cuota, interés, capital y saldo
            </caption>
            <thead className="text-left text-muted-foreground">
              <tr>
                <th scope="col" className="px-2 py-2 font-medium">
                  #
                </th>
                <th scope="col" className="px-2 py-2 font-medium">
                  Fecha
                </th>
                <th scope="col" className="px-2 py-2 text-right font-medium">
                  Cuota
                </th>
                <th scope="col" className="px-2 py-2 text-right font-medium">
                  Interés
                </th>
                <th scope="col" className="px-2 py-2 text-right font-medium">
                  Capital
                </th>
                <th scope="col" className="px-2 py-2 text-right font-medium">
                  Saldo
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.n} className={cn('border-t', r.n <= paid && 'text-muted-foreground')}>
                  <td className="px-2 py-1.5">
                    {r.n}
                    {r.n <= paid && <span className="sr-only"> (pagada)</span>}
                  </td>
                  <td className="px-2 py-1.5 whitespace-nowrap">{fmtDay(r.dueDate)}</td>
                  <td className="px-2 py-1.5 text-right">{money(r.payment)}</td>
                  <td className="px-2 py-1.5 text-right">{money(r.interest)}</td>
                  <td className="px-2 py-1.5 text-right">{money(r.principal)}</td>
                  <td className="px-2 py-1.5 text-right">{money(r.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-2 pt-2 text-xs text-muted-foreground">
            Estimada con interés mensual sobre el saldo; tu banco puede calcular por días y variar
            unos colones.
          </p>
        </div>
      )}
    </details>
  )
}
