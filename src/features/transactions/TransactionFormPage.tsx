import { zodResolver } from '@hookform/resolvers/zod'
import {
  ChevronDown,
  ChevronUp,
  Globe,
  LoaderCircle,
  Repeat,
  Sparkles,
  Trash2,
  TriangleAlert,
  Wallet,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'

import { PageHeader } from '@/app/pages/PageHeader'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FieldError } from '@/components/FieldError'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { useAccounts, type Account } from '@/features/accounts/api'
import { useCategories, useSeedCategories, type Category } from '@/features/categories/api'
import { CategoryIcon } from '@/features/categories/CategoryIcon'
import { pickTopCategories } from './topCategories'
import { useCategoryUsage } from './useCategoryUsage'
import { toLocalDateKey } from '@/lib/dates'
import { useDismissEmail, useUnparsedEmails, type UnparsedEmail } from '@/features/review/api'
import {
  CURRENCIES,
  CURRENCY_SYMBOL,
  formatForeign,
  minorToInput,
  type Currency,
} from '@/lib/money'
import { cn } from '@/lib/utils'
import {
  useDeleteTransaction,
  useSaveTransaction,
  useTransaction,
  type TxKind,
  type TxRow,
} from './api'
import { getLastAccountId, setLastAccountId } from './prefs'
import { makeTxSchema, toTxInput, type TxFormValues } from './txForm'

const KINDS: { value: TxKind; label: string; param: string }[] = [
  { value: 'expense', label: 'Gasto', param: 'gasto' },
  { value: 'income', label: 'Ingreso', param: 'ingreso' },
  { value: 'transfer', label: 'Transferencia', param: 'transferencia' },
]

/** Categories shown before "Ver todas": two rows of three on a phone (the selected one always among them). */
const TOP_CATEGORIES = 6

export function TransactionFormPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const accounts = useAccounts()
  const categories = useCategories()
  const tx = useTransaction(id)
  // "Registrar" from "Por revisar": prefill from that email and dismiss it after saving.
  const ingestId = id ? null : Number(params.get('correo')) || null
  const unparsed = useUnparsedEmails(ingestId !== null)
  const ingest = ingestId ? unparsed.data?.find((e) => e.id === ingestId) : undefined
  const title = id ? 'Editar movimiento' : 'Nuevo movimiento'
  const back = id ? '/movimientos' : ingestId ? '/revisar' : undefined

  if (
    accounts.isPending ||
    categories.isPending ||
    (id && tx.isPending) ||
    (ingestId && unparsed.isPending)
  )
    return (
      <>
        <PageHeader title={title} back={back} />
        <LoadingBlock />
      </>
    )
  if (accounts.isError || categories.isError || (id && tx.isError))
    return (
      <>
        <PageHeader title={title} back={back} />
        <ErrorBlock
          onRetry={() => {
            void accounts.refetch()
            void categories.refetch()
            if (id) void tx.refetch()
          }}
        />
      </>
    )
  if (id && !tx.data)
    return (
      <>
        <PageHeader title={title} back={back} />
        <p className="text-muted-foreground">El movimiento no existe.</p>
      </>
    )

  const usable = accounts.data.filter(
    (a) => !a.archived || a.id === tx.data?.account_id || a.id === tx.data?.to_account_id,
  )
  if (usable.length === 0)
    return (
      <>
        <PageHeader title={title} back={back} />
        <div className="max-w-lg">
          <EmptyBlock icon={Wallet} title="Primero agrega una cuenta">
            <p className="text-sm text-muted-foreground">
              Cada movimiento sale de una cuenta: banco, tarjeta o efectivo.
            </p>
            <Button asChild>
              <Link to="/ajustes/cuentas/nueva">Agregar cuenta</Link>
            </Button>
          </EmptyBlock>
        </div>
      </>
    )

  const initialKind = KINDS.find((k) => k.param === params.get('tipo'))?.value ?? 'expense'
  return (
    <TransactionForm
      key={id ?? `new-${ingest?.id ?? ''}`}
      title={title}
      back={back}
      tx={tx.data ?? undefined}
      ingest={ingest}
      accounts={usable}
      categories={categories.data}
      initialKind={initialKind}
    />
  )
}

interface FormProps {
  title: string
  back?: string
  tx?: TxRow
  accounts: Account[]
  categories: Category[]
  initialKind: TxKind
  ingest?: UnparsedEmail
}

/** Spending accounts before savings; colones before dollars. */
const rankAccount = (a: Account) => (a.kind === 'savings' ? 2 : 0) + (a.currency === 'CRC' ? 0 : 1)

/** Last used account (optionally of a currency), otherwise the best ranked one. */
function pickAccount(accounts: Account[], currency?: Currency): Account | undefined {
  const pool = currency ? accounts.filter((a) => a.currency === currency) : accounts
  const last = getLastAccountId()
  return (
    pool.find((a) => a.id === last) ?? [...pool].sort((a, b) => rankAccount(a) - rankAccount(b))[0]
  )
}

function defaultValues(
  tx: TxRow | undefined,
  accounts: Account[],
  kind: TxKind,
  ingest?: UnparsedEmail,
): TxFormValues {
  if (tx) {
    const to = accounts.find((a) => a.id === tx.to_account_id)
    return {
      kind: tx.kind,
      amount: minorToInput(tx.amount_minor, tx.currency),
      // An import may arrive without account: suggest one in the receipt's currency.
      accountId: tx.account_id ?? pickAccount(accounts, tx.currency)?.id ?? '',
      toAccountId: tx.to_account_id ?? '',
      toAmount: tx.to_amount_minor && to ? minorToInput(tx.to_amount_minor, to.currency) : '',
      categoryId: tx.category_id ?? '',
      date: toLocalDateKey(tx.occurred_at),
      merchant: tx.merchant ?? '',
      note: tx.note ?? '',
    }
  }
  const byCard = ingest?.card_last4
    ? accounts.find((a) => a.card_last4 === ingest.card_last4)
    : undefined
  const accountId = byCard?.id ?? pickAccount(accounts)?.id ?? ''
  const original = foreignLabel(ingest)
  return {
    kind,
    amount: '',
    accountId,
    toAccountId: accounts.find((a) => a.id !== accountId)?.id ?? '',
    toAmount: '',
    categoryId: '',
    // Purchase date if the email had one; otherwise when the email arrived.
    date: toLocalDateKey(ingest ? new Date(ingest.occurred_at ?? ingest.received_at) : new Date()),
    merchant: ingest?.merchant ?? '',
    note: original ? `Compra en ${original}` : '',
  }
}

const foreignLabel = (e?: UnparsedEmail) =>
  e?.original_currency && e.original_amount_minor
    ? formatForeign(e.original_amount_minor, e.original_currency)
    : null

function TransactionForm({
  title,
  back,
  tx,
  accounts,
  categories,
  initialKind,
  ingest,
}: FormProps) {
  const navigate = useNavigate()
  const save = useSaveTransaction()
  const dismissEmail = useDismissEmail()
  const original = foreignLabel(ingest)
  const remove = useDeleteTransaction()
  const seed = useSeedCategories()
  const usage = useCategoryUsage()
  // Phone-first: the most used categories first, the rest one tap away ("Ver todas").
  const [allCategories, setAllCategories] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const today = toLocalDateKey(new Date())
  const pending = tx?.status === 'pending_review'
  // A CRC/USD receipt from the bank fixes the currency (foreign purchases arrive without a tx).
  const lockedCurrency: Currency | null = tx?.source === 'email' ? tx.currency : null
  const [confirmDelete, setConfirmDelete] = useState(false)

  const refs = useMemo(() => accounts.map((a) => ({ id: a.id, currency: a.currency })), [accounts])
  const schema = useMemo(() => makeTxSchema(refs, today), [refs, today])

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<TxFormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues(tx, accounts, initialKind, ingest),
  })

  const [kind, accountId, toAccountId] = useWatch({
    control,
    name: ['kind', 'accountId', 'toAccountId'],
  })
  const from = accounts.find((a) => a.id === accountId)
  const to = accounts.find((a) => a.id === toAccountId)
  const crossCurrency = kind === 'transfer' && from && to && from.currency !== to.currency
  const currency: Currency = from?.currency ?? 'CRC'
  const [missingCurrency, setMissingCurrency] = useState<Currency | null>(() =>
    lockedCurrency && !accounts.some((a) => a.currency === lockedCurrency) ? lockedCurrency : null,
  )
  /** Currency shown to the user: the chosen one, even when it has no account yet. */
  const shownCurrency = missingCurrency ?? currency
  const currencyName = (c: Currency) => (c === 'CRC' ? 'colones' : 'dólares')

  /** The currency comes from the account: switching currency switches account. */
  const chooseCurrency = (c: Currency) => {
    if (lockedCurrency && c !== lockedCurrency) return
    if (c === currency) return setMissingCurrency(null)
    const next = pickAccount(accounts, c)
    if (!next) return setMissingCurrency(c)
    setMissingCurrency(null)
    setValue('accountId', next.id)
    if (toAccountId === next.id) setValue('toAccountId', '')
  }
  const kindCategories = categories.filter(
    (c) =>
      c.kind === (kind === 'income' ? 'income' : 'expense') &&
      (!c.archived || c.id === tx?.category_id),
  )

  const onSubmit = handleSubmit(async (values) => {
    // Never save the old account/currency while the user has picked another currency.
    if (missingCurrency) return
    setServerError(null)
    try {
      const input = toTxInput(values, refs, { original: tx })
      // Saving a pending import from Gmail confirms it.
      const { queued } = await save.mutateAsync({
        id: tx?.id,
        input: pending ? { ...input, status: 'confirmed' } : input,
        // Only brand-new manual movements can wait offline (imports must dismiss their email).
        allowQueue: !tx && !ingest,
      })
      if (queued) {
        setLastAccountId(values.accountId)
        navigate('/movimientos')
        return
      }
      setLastAccountId(values.accountId)
      if (ingest) {
        // The movement is saved; if this fails the email just stays in "Por revisar".
        await dismissEmail.mutateAsync(ingest.id).catch(() => {})
      }
      navigate(pending || ingest ? '/revisar' : '/movimientos')
    } catch {
      setServerError('No se pudo guardar. Revisa tu conexión.')
    }
  })

  return (
    <>
      <PageHeader
        title={title}
        back={back}
        actions={
          <Button
            type="submit"
            form="tx-form"
            disabled={save.isPending || missingCurrency !== null}
          >
            {save.isPending && <LoaderCircle className="animate-spin" aria-hidden />}
            {pending ? 'Confirmar' : 'Guardar'}
          </Button>
        }
      />
      <form
        id="tx-form"
        onSubmit={onSubmit}
        noValidate
        className="flex max-w-lg flex-col gap-4 lg:grid lg:max-w-none lg:grid-cols-2 lg:grid-rows-[repeat(7,auto)_1fr] lg:items-start lg:gap-x-8"
      >
        <Controller
          control={control}
          name="kind"
          render={({ field }) => (
            <div
              role="radiogroup"
              aria-label="Tipo de movimiento"
              className="grid grid-cols-3 gap-1 rounded-2xl bg-secondary p-1 lg:col-start-1"
            >
              {KINDS.map((k) => (
                <button
                  key={k.value}
                  type="button"
                  role="radio"
                  aria-checked={field.value === k.value}
                  onClick={() => {
                    field.onChange(k.value)
                    setValue('categoryId', '')
                  }}
                  className={cn(
                    'min-h-11 rounded-xl text-sm font-semibold transition-[background-color,color,box-shadow] duration-200',
                    field.value === k.value
                      ? k.value === 'expense'
                        ? 'bg-expense text-expense-foreground shadow-sm'
                        : k.value === 'income'
                          ? 'bg-income text-income-foreground shadow-sm'
                          : 'bg-filete text-sidebar-highlight-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {k.label}
                </button>
              ))}
            </div>
          )}
        />

        {original && (
          <p
            role="status"
            className="flex gap-2 rounded-xl border border-filete/70 bg-accent p-3 text-sm text-accent-foreground lg:col-start-1"
          >
            <Globe className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              Compra en otra moneda: <strong className="tabular">{original}</strong>. Escribe el
              monto en ₡ o $ que te cobraron (estado de cuenta o app del banco).
            </span>
          </p>
        )}

        <Card
          className={cn(
            'transition-colors duration-300 lg:col-start-1',
            kind === 'expense' &&
              'border-expense/30 bg-[color-mix(in_oklab,var(--expense)_6%,var(--card))]',
            kind === 'income' &&
              'border-income/30 bg-[color-mix(in_oklab,var(--income)_6%,var(--card))]',
            kind === 'transfer' &&
              'border-foreground/20 bg-[color-mix(in_oklab,var(--filete)_10%,var(--card))]',
          )}
        >
          <CardContent className="flex flex-col gap-2 pt-5">
            <div className="flex items-baseline justify-center gap-1">
              <span className="numeral text-4xl font-extrabold text-muted-foreground" aria-hidden>
                {CURRENCY_SYMBOL[shownCurrency]}
              </span>
              <Input
                id="tx-amount"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                aria-label={`Monto en ${shownCurrency}`}
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={errors.amount ? 'tx-amount-err' : undefined}
                className={cn(
                  // Sized to its content so the ₡ sits right against the figure.
                  'numeral h-20 w-auto max-w-full min-w-[1.5ch] border-0 bg-transparent px-1 text-center text-5xl font-extrabold shadow-none [field-sizing:content] placeholder:text-muted-foreground/60 focus-visible:outline-offset-0 focus:placeholder:text-transparent',
                  kind === 'expense' && 'text-expense',
                  kind === 'income' && 'text-income',
                )}
                {...register('amount')}
              />
            </div>
            <div className="text-center">
              <FieldError id="tx-amount-err" message={errors.amount?.message} />
            </div>

            <div className="mt-2 flex flex-col gap-3 border-t pt-4">
              <div
                role="radiogroup"
                aria-label="Moneda"
                className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1"
              >
                {CURRENCIES.map((c) => {
                  const selected = shownCurrency === c
                  const locked = lockedCurrency !== null && c !== lockedCurrency
                  return (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={locked}
                      aria-describedby={lockedCurrency ? 'tx-currency-lock' : undefined}
                      onClick={() => chooseCurrency(c)}
                      className={cn(
                        'min-h-11 rounded-lg text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50',
                        selected
                          ? 'bg-card text-foreground shadow-sm'
                          : 'text-muted-foreground enabled:hover:text-foreground',
                      )}
                    >
                      {c === 'CRC' ? '₡ Colones' : '$ Dólares'}
                    </button>
                  )
                })}
              </div>

              {lockedCurrency && (
                <p id="tx-currency-lock" className="text-sm text-muted-foreground">
                  La moneda viene del comprobante del banco y no se puede cambiar.
                </p>
              )}

              {missingCurrency ? (
                <div
                  role="alert"
                  className="flex flex-col gap-3 rounded-xl border border-warning-border bg-warning-surface p-4 text-warning-surface-foreground"
                >
                  <div className="flex gap-2">
                    <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
                    <div className="flex flex-col gap-1">
                      <p className="font-semibold">
                        No tienes cuentas en {currencyName(missingCurrency)}
                      </p>
                      <p className="text-sm">
                        No se puede guardar este movimiento en {currencyName(missingCurrency)} hasta
                        que agregues una cuenta en esa moneda.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm">
                      <Link to="/ajustes/cuentas/nueva">
                        Agregar cuenta en {currencyName(missingCurrency)}
                      </Link>
                    </Button>
                    {!lockedCurrency && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setMissingCurrency(null)}
                      >
                        Seguir en {currencyName(currency)}
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="tx-account">{kind === 'transfer' ? 'Desde' : 'Cuenta'}</Label>
                  <Select
                    id="tx-account"
                    aria-invalid={Boolean(errors.accountId)}
                    {...register('accountId')}
                  >
                    {accounts
                      .filter((a) => a.currency === currency)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                  </Select>
                  <FieldError id="tx-account-err" message={errors.accountId?.message} />
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {kind !== 'transfer' && (
          <section
            aria-labelledby="tx-cat-label"
            className="flex flex-col gap-2 lg:sticky lg:top-4 lg:col-start-2 lg:row-start-1 lg:row-end-[-1]"
          >
            <h2 id="tx-cat-label" className="px-1 text-sm font-medium">
              Categoría
            </h2>
            {kindCategories.length === 0 ? (
              <Card className="flex flex-col items-start gap-2 p-4">
                <p className="text-sm text-muted-foreground">No tienes categorías de este tipo.</p>
                {categories.length === 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => seed.mutate()}
                    disabled={seed.isPending}
                  >
                    <Sparkles aria-hidden /> Crear categorías sugeridas
                  </Button>
                ) : (
                  <Button asChild variant="outline">
                    <Link to="/ajustes/categorias/nueva">Crear categoría</Link>
                  </Button>
                )}
              </Card>
            ) : (
              <Controller
                control={control}
                name="categoryId"
                render={({ field }) => {
                  const shown = allCategories
                    ? kindCategories
                    : pickTopCategories(
                        kindCategories,
                        usage.data ?? new Map<string, number>(),
                        TOP_CATEGORIES,
                        field.value,
                      )
                  const hidden = kindCategories.length - shown.length
                  return (
                    <>
                      <div
                        role="radiogroup"
                        aria-labelledby="tx-cat-label"
                        aria-invalid={Boolean(errors.categoryId)}
                        aria-describedby={errors.categoryId ? 'tx-cat-err' : undefined}
                        className="stagger grid grid-cols-3 gap-2 sm:grid-cols-4"
                      >
                        {shown.map((c) => {
                          const selected = field.value === c.id
                          return (
                            <button
                              key={c.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => field.onChange(selected ? '' : c.id)}
                              className={cn(
                                'flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border p-2 text-center text-xs font-medium transition-[background-color,border-color,box-shadow,transform] duration-200',
                                selected
                                  ? 'font-semibold motion-safe:scale-[1.03]'
                                  : 'bg-card hover:bg-secondary',
                              )}
                              // The chosen category takes on its own color (text stays foreground).
                              style={
                                selected
                                  ? {
                                      borderColor: c.color ?? 'var(--primary)',
                                      backgroundColor: `color-mix(in oklab, ${c.color ?? 'var(--primary)'} 16%, var(--card))`,
                                      boxShadow: `0 0 0 1px ${c.color ?? 'var(--primary)'}, 0 6px 14px -8px ${c.color ?? 'var(--primary)'}`,
                                    }
                                  : undefined
                              }
                            >
                              <CategoryIcon icon={c.icon} color={c.color} className="size-9" />
                              <span className="line-clamp-2 leading-tight">{c.name}</span>
                            </button>
                          )
                        })}
                      </div>
                      {(hidden > 0 || allCategories) && kindCategories.length > TOP_CATEGORIES && (
                        <Button
                          type="button"
                          variant="outline"
                          aria-expanded={allCategories}
                          onClick={() => setAllCategories((v) => !v)}
                        >
                          {allCategories ? (
                            <>
                              <ChevronUp aria-hidden /> Ver solo las más usadas
                            </>
                          ) : (
                            <>
                              <ChevronDown aria-hidden /> Ver todas las categorías (
                              {kindCategories.length})
                            </>
                          )}
                        </Button>
                      )}
                    </>
                  )
                }}
              />
            )}
            <FieldError id="tx-cat-err" message={errors.categoryId?.message} />
          </section>
        )}

        <Card className="lg:col-start-1">
          <CardContent className="flex flex-col gap-4 pt-5">
            {kind === 'transfer' && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="tx-to-account">Hacia</Label>
                <Select
                  id="tx-to-account"
                  aria-invalid={Boolean(errors.toAccountId)}
                  aria-describedby={errors.toAccountId ? 'tx-to-account-err' : undefined}
                  {...register('toAccountId')}
                >
                  <option value="">Elige una cuenta</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.currency})
                    </option>
                  ))}
                </Select>
                <FieldError id="tx-to-account-err" message={errors.toAccountId?.message} />
              </div>
            )}

            {crossCurrency && to && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="tx-to-amount">Monto recibido ({to.currency})</Label>
                <Input
                  id="tx-to-amount"
                  inputMode="decimal"
                  autoComplete="off"
                  className="tabular"
                  aria-invalid={Boolean(errors.toAmount)}
                  aria-describedby="tx-to-amount-hint"
                  {...register('toAmount')}
                />
                <p id="tx-to-amount-hint" className="text-sm text-muted-foreground">
                  Lo que se acreditó en la cuenta destino según el tipo de cambio del banco.
                </p>
                <FieldError id="tx-to-amount-err" message={errors.toAmount?.message} />
              </div>
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="tx-date">Fecha</Label>
              <Input
                id="tx-date"
                type="date"
                max={today}
                aria-invalid={Boolean(errors.date)}
                {...register('date')}
              />
              <FieldError id="tx-date-err" message={errors.date?.message} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="tx-merchant">
                {kind === 'income' ? 'De quién / descripción' : 'Comercio / descripción'}
              </Label>
              <Input
                id="tx-merchant"
                autoComplete="off"
                maxLength={120}
                placeholder={kind === 'income' ? 'Ej. Empresa S.A.' : 'Ej. Automercado'}
                {...register('merchant')}
              />
              <FieldError id="tx-merchant-err" message={errors.merchant?.message} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="tx-note">Nota (opcional)</Label>
              <textarea
                id="tx-note"
                rows={2}
                maxLength={500}
                className="min-h-11 w-full rounded-xl border bg-card px-3 py-2 text-base shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                {...register('note')}
              />
              <FieldError id="tx-note-err" message={errors.note?.message} />
            </div>
          </CardContent>
        </Card>

        {serverError && (
          <p
            role="alert"
            className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive lg:col-start-1"
          >
            {serverError}
          </p>
        )}

        {/* Phone: stays above the bottom nav while scrolling, within thumb reach. */}
        <Button
          type="submit"
          size="lg"
          className="sticky bottom-[calc(6rem+env(safe-area-inset-bottom))] z-30 shadow-[0_10px_24px_-10px_rgb(27_20_20/0.6)] lg:static lg:col-start-1 lg:shadow-none"
          disabled={save.isPending || missingCurrency !== null}
        >
          {save.isPending && <LoaderCircle className="animate-spin" aria-hidden />}
          {pending ? 'Confirmar' : 'Guardar'}
        </Button>

        {tx && tx.kind !== 'transfer' && !tx.loan_payment_id && !pending && (
          <Button asChild variant="outline" className="lg:col-start-1">
            <Link to={`/ajustes/recurrentes/nuevo?desde=${tx.id}`}>
              <Repeat aria-hidden /> Hacer recurrente
            </Link>
          </Button>
        )}
        {tx && (
          <Button
            type="button"
            variant="outline"
            className="text-destructive lg:col-start-1"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 aria-hidden /> Eliminar movimiento
          </Button>
        )}
      </form>

      {tx && (
        <ConfirmDialog
          open={confirmDelete}
          title="¿Eliminar este movimiento?"
          description="Esta acción no se puede deshacer."
          confirmLabel="Eliminar"
          destructive
          pending={remove.isPending}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            try {
              await remove.mutateAsync(tx.id)
              navigate('/movimientos')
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
