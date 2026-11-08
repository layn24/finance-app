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
import { CURRENCIES, minorToInput, parseMoneyInput } from '@/lib/money'
import { cn } from '@/lib/utils'
import {
  ACCOUNT_KINDS,
  useAccounts,
  useDeleteAccount,
  useSaveAccount,
  type Account,
  type AccountInput,
} from './api'

const schema = z.object({
  name: z.string().trim().min(1, 'Ingresa un nombre.').max(60, 'Máximo 60 caracteres.'),
  kind: z.enum(['checking', 'savings', 'credit_card', 'cash', 'digital_wallet']),
  currency: z.enum(CURRENCIES),
  opening: z
    .string()
    .refine((s) => s.trim() === '' || parseMoneyInput(s, 'CRC') !== null, 'Monto no válido.'),
  cardLast4: z
    .string()
    .trim()
    .refine((s) => s === '' || /^\d{4}$/.test(s), 'Deben ser 4 dígitos.'),
  color: z.string().nullable(),
})
type Values = z.infer<typeof schema>

function toAccountInput(v: Values, archived: boolean): AccountInput {
  return {
    name: v.name.trim(),
    kind: v.kind,
    currency: v.currency,
    opening_balance_minor:
      v.opening.trim() === '' ? 0 : (parseMoneyInput(v.opening, v.currency) ?? 0),
    card_last4: v.cardLast4.trim() || null,
    color: v.color,
    archived,
  }
}

function errorMessage(error: unknown, action: 'save' | 'delete'): string {
  const code = (error as { code?: string } | null)?.code
  if (code === '23514' && action === 'save')
    return 'No puedes cambiar la moneda de una cuenta que ya tiene movimientos.'
  if (code === '23503' && action === 'delete')
    return 'Esta cuenta tiene movimientos y no se puede eliminar. Archívala en su lugar.'
  return action === 'save'
    ? 'No se pudo guardar. Revisa tu conexión.'
    : 'No se pudo eliminar. Revisa tu conexión.'
}

export function AccountFormPage() {
  const { id } = useParams()
  const accounts = useAccounts()
  const title = id ? 'Editar cuenta' : 'Nueva cuenta'

  if (id && accounts.isPending)
    return (
      <>
        <PageHeader narrow title={title} back="/ajustes/cuentas" />
        <LoadingBlock />
      </>
    )
  if (id && accounts.isError)
    return (
      <>
        <PageHeader narrow title={title} back="/ajustes/cuentas" />
        <ErrorBlock onRetry={() => void accounts.refetch()} />
      </>
    )
  const account = id ? accounts.data?.find((a) => a.id === id) : undefined
  if (id && !account)
    return (
      <>
        <PageHeader narrow title={title} back="/ajustes/cuentas" />
        <p className="text-muted-foreground">La cuenta no existe.</p>
      </>
    )
  return <AccountForm key={id ?? 'new'} account={account} title={title} />
}

function AccountForm({ account, title }: { account?: Account; title: string }) {
  const navigate = useNavigate()
  const save = useSaveAccount()
  const remove = useDeleteAccount()
  const [serverError, setServerError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: account
      ? {
          name: account.name,
          kind: account.kind,
          currency: account.currency,
          opening: account.opening_balance_minor
            ? minorToInput(account.opening_balance_minor, account.currency)
            : '',
          cardLast4: account.card_last4 ?? '',
          color: account.color,
        }
      : {
          name: '',
          kind: 'checking',
          currency: 'CRC',
          opening: '',
          cardLast4: '',
          color: '#0F766E',
        },
  })
  const kind = useWatch({ control, name: 'kind' })

  const persist = async (values: Values, archived: boolean) => {
    setServerError(null)
    try {
      await save.mutateAsync({ id: account?.id, input: toAccountInput(values, archived) })
      navigate('/ajustes/cuentas')
    } catch (e) {
      setServerError(errorMessage(e, 'save'))
    }
  }

  return (
    <>
      <PageHeader narrow title={title} back="/ajustes/cuentas" />
      <form
        onSubmit={handleSubmit((v) => persist(v, account?.archived ?? false))}
        noValidate
        className="mx-auto flex w-full max-w-2xl flex-col gap-4"
      >
        <Card>
          <CardContent className="flex flex-col gap-4 pt-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="acc-name">Nombre</Label>
              <Input
                id="acc-name"
                placeholder="Ej. BAC débito"
                autoComplete="off"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'acc-name-err' : undefined}
                {...register('name')}
              />
              <FieldError id="acc-name-err" message={errors.name?.message} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="acc-kind">Tipo</Label>
              <Select id="acc-kind" {...register('kind')}>
                {ACCOUNT_KINDS.map((k) => (
                  <option key={k.value} value={k.value}>
                    {k.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <p id="acc-currency-label" className="text-sm font-medium">
                Moneda
              </p>
              <Controller
                control={control}
                name="currency"
                render={({ field }) => (
                  <div
                    role="radiogroup"
                    aria-labelledby="acc-currency-label"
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

            <div className="flex flex-col gap-2">
              <Label htmlFor="acc-opening">Saldo inicial</Label>
              <Input
                id="acc-opening"
                inputMode="decimal"
                placeholder="0"
                autoComplete="off"
                className="tabular"
                aria-invalid={Boolean(errors.opening)}
                aria-describedby="acc-opening-hint"
                {...register('opening')}
              />
              <p id="acc-opening-hint" className="text-sm text-muted-foreground">
                {kind === 'credit_card'
                  ? 'Si ya debes algo en la tarjeta, ingrésalo en negativo (ej. -150000).'
                  : 'El saldo que tenía la cuenta al empezar a usar la app.'}
              </p>
              <FieldError id="acc-opening-err" message={errors.opening?.message} />
            </div>

            {(kind === 'credit_card' || kind === 'checking' || kind === 'savings') && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="acc-last4">Últimos 4 dígitos de la tarjeta (opcional)</Label>
                <Input
                  id="acc-last4"
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="off"
                  className="tabular w-32"
                  aria-invalid={Boolean(errors.cardLast4)}
                  aria-describedby="acc-last4-hint"
                  {...register('cardLast4')}
                />
                <p id="acc-last4-hint" className="text-sm text-muted-foreground">
                  Sirve para asignar los comprobantes de Gmail a esta cuenta.
                </p>
                <FieldError id="acc-last4-err" message={errors.cardLast4?.message} />
              </div>
            )}

            <div className="flex flex-col gap-2">
              <p id="acc-color-label" className="text-sm font-medium">
                Color
              </p>
              <Controller
                control={control}
                name="color"
                render={({ field }) => (
                  <ColorSwatches
                    value={field.value}
                    onChange={field.onChange}
                    labelledBy="acc-color-label"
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

        {account && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={save.isPending}
              onClick={handleSubmit((v) => persist(v, !account.archived))}
            >
              {account.archived ? (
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

      {account && (
        <ConfirmDialog
          open={confirmDelete}
          title="¿Eliminar esta cuenta?"
          description="Solo se puede eliminar si no tiene movimientos. Esta acción no se puede deshacer."
          confirmLabel="Eliminar"
          destructive
          pending={remove.isPending}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            setServerError(null)
            try {
              await remove.mutateAsync(account.id)
              navigate('/ajustes/cuentas')
            } catch (e) {
              setConfirmDelete(false)
              setServerError(errorMessage(e, 'delete'))
            }
          }}
        />
      )}
    </>
  )
}
