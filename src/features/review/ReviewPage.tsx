import { Check, CircleCheck, Globe, MailQuestion, PencilLine, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'

import { PageHeader } from '@/app/pages/PageHeader'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAccounts } from '@/features/accounts/api'
import { useCategories } from '@/features/categories/api'
import { CategoryIcon } from '@/features/categories/CategoryIcon'
import { formatDate } from '@/lib/dates'
import { formatForeign, formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { CARD_GRID, LIST_GRID, LIST_ITEM } from '@/lib/layout'
import {
  useDismissEmail,
  usePendingTransactions,
  useSetTransactionStatus,
  useUnparsedEmails,
} from './api'

export function ReviewPage() {
  const pending = usePendingTransactions()
  const unparsed = useUnparsedEmails()
  const accounts = useAccounts()
  const categories = useCategories()
  const setStatus = useSetTransactionStatus()
  const dismiss = useDismissEmail()
  const [error, setError] = useState<string | null>(null)

  const accountMap = useMemo(
    () => new Map((accounts.data ?? []).map((a) => [a.id, a])),
    [accounts.data],
  )
  const categoryMap = useMemo(
    () => new Map((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  )

  const header = <PageHeader title="Por revisar" back="/" />
  if (pending.isPending || unparsed.isPending)
    return (
      <>
        {header}
        <LoadingBlock />
      </>
    )
  if (pending.isError || unparsed.isError)
    return (
      <>
        {header}
        <ErrorBlock
          onRetry={() => {
            void pending.refetch()
            void unparsed.refetch()
          }}
        />
      </>
    )

  // One section per origin: Gmail imports and recurring movements waiting for their amount.
  const groups = [
    {
      key: 'email',
      title: 'Importados de Gmail',
      txs: pending.data.filter((t) => t.source !== 'recurring'),
    },
    {
      key: 'recurring',
      title: 'Recurrentes por confirmar',
      txs: pending.data.filter((t) => t.source === 'recurring'),
    },
  ].filter((g) => g.txs.length > 0)
  const foreign = unparsed.data.filter((e) => e.original_currency && e.original_amount_minor)
  const emails = unparsed.data.filter((e) => !e.original_currency)
  const run = async (fn: () => Promise<unknown>) => {
    setError(null)
    try {
      await fn()
    } catch {
      setError('No se pudo guardar. Revisa tu conexión.')
    }
  }

  return (
    <>
      {header}
      <div className="flex flex-col gap-4">
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        {groups.length === 0 && emails.length === 0 && foreign.length === 0 ? (
          <EmptyBlock icon={CircleCheck} title="Todo al día">
            <p className="text-sm text-muted-foreground">
              Los comprobantes que lleguen a Gmail aparecerán aquí para que los confirmes.
            </p>
            <Button asChild variant="outline">
              <Link to="/ajustes/gmail">Configurar Gmail</Link>
            </Button>
          </EmptyBlock>
        ) : null}

        {groups.map(({ key, title, txs }) => (
          <section key={key} aria-labelledby={`pending-${key}`} className="flex flex-col gap-2">
            <h2 id={`pending-${key}`} className="px-1 text-sm font-medium text-muted-foreground">
              {title} ({txs.length})
            </h2>
            <div className={CARD_GRID}>
              {txs.map((tx) => {
                const account = tx.account_id ? accountMap.get(tx.account_id) : undefined
                const category = tx.category_id ? categoryMap.get(tx.category_id) : undefined
                // One-tap confirm only when nothing is missing (account and category).
                const ready = Boolean(account) && (tx.kind === 'transfer' || Boolean(category))
                return (
                  <Card key={tx.id} className="flex flex-col gap-3 p-4">
                    <div className="flex items-start gap-3">
                      <CategoryIcon icon={category?.icon} color={category?.color} />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-medium">
                          {tx.merchant ?? (tx.kind === 'income' ? 'Ingreso' : 'Gasto')}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          {formatDate(tx.occurred_at)}
                        </span>
                      </div>
                      <span
                        className={cn(
                          'tabular shrink-0 font-semibold',
                          tx.kind === 'expense' ? 'text-expense' : 'text-income',
                        )}
                      >
                        {tx.kind === 'expense' ? '−' : '+'}
                        {formatMoney(tx.amount_minor, tx.currency)}
                      </span>
                    </div>
                    <dl className="grid grid-cols-2 gap-x-3 text-sm">
                      <dt className="text-muted-foreground">Cuenta</dt>
                      <dd className={cn('truncate text-right', !account && 'text-warning-ink')}>
                        {account?.name ?? 'Falta elegirla'}
                      </dd>
                      <dt className="text-muted-foreground">Categoría</dt>
                      <dd className={cn('truncate text-right', !category && 'text-warning-ink')}>
                        {category?.name ?? 'Falta elegirla'}
                      </dd>
                    </dl>
                    <div className="grid grid-cols-3 gap-2">
                      <Button
                        variant="ghost"
                        onClick={() =>
                          run(() => setStatus.mutateAsync({ id: tx.id, status: 'discarded' }))
                        }
                        aria-label={`Descartar ${tx.merchant ?? 'movimiento'}`}
                      >
                        <X aria-hidden /> Descartar
                      </Button>
                      <Button asChild variant="outline">
                        <Link
                          to={`/movimientos/${tx.id}`}
                          aria-label={`Editar ${tx.merchant ?? 'movimiento'}`}
                        >
                          <PencilLine aria-hidden /> Editar
                        </Link>
                      </Button>
                      {ready ? (
                        <Button
                          onClick={() =>
                            run(() => setStatus.mutateAsync({ id: tx.id, status: 'confirmed' }))
                          }
                          aria-label={`Confirmar ${tx.merchant ?? 'movimiento'}`}
                        >
                          <Check aria-hidden /> Confirmar
                        </Button>
                      ) : (
                        <Button asChild>
                          <Link to={`/movimientos/${tx.id}`}>Completar</Link>
                        </Button>
                      )}
                    </div>
                  </Card>
                )
              })}
            </div>
          </section>
        ))}

        {foreign.length > 0 && (
          <section aria-labelledby="foreign-title" className="flex flex-col gap-2">
            <h2 id="foreign-title" className="px-1 text-sm font-medium text-muted-foreground">
              Compras en otra moneda ({foreign.length})
            </h2>
            <p className="px-1 text-sm text-muted-foreground">
              El banco cobra con su tipo de cambio. Escribe el monto en ₡ o $ que aparece en tu
              estado de cuenta o en la app del banco.
            </p>
            <div className={CARD_GRID}>
              {foreign.map((e) => {
                const original = formatForeign(
                  e.original_amount_minor ?? 0,
                  e.original_currency ?? '',
                )
                const name = e.merchant ?? 'Compra'
                return (
                  <Card key={e.id} className="flex flex-col gap-3 p-4">
                    <div className="flex items-start gap-3">
                      <Globe className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-medium">{name}</span>
                        <span className="text-sm text-muted-foreground">
                          {formatDate(e.occurred_at ?? e.received_at)}
                          {e.card_last4 && ` · •••• ${e.card_last4}`}
                        </span>
                      </div>
                      <span className="tabular shrink-0 font-semibold">{original}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        variant="ghost"
                        onClick={() => run(() => dismiss.mutateAsync(e.id))}
                        aria-label={`Descartar compra en otra moneda ${name}`}
                      >
                        <X aria-hidden /> Descartar
                      </Button>
                      <Button asChild>
                        <Link
                          to={`/nuevo?correo=${e.id}`}
                          aria-label={`Registrar ${name} (${original})`}
                        >
                          <PencilLine aria-hidden /> Registrar
                        </Link>
                      </Button>
                    </div>
                  </Card>
                )
              })}
            </div>
          </section>
        )}

        {emails.length > 0 && (
          <section aria-labelledby="unparsed-title" className="flex flex-col gap-2">
            <h2 id="unparsed-title" className="px-1 text-sm font-medium text-muted-foreground">
              Correos no reconocidos ({emails.length})
            </h2>
            <p className="px-1 text-sm text-muted-foreground">
              No se pudo leer el monto. Revisa el correo y regístralo a mano, o descártalo.
            </p>
            <Card className={LIST_GRID}>
              {emails.map((e) => (
                <div
                  key={e.id}
                  className={cn('flex flex-wrap items-center gap-3 px-4 py-3', LIST_ITEM)}
                >
                  <MailQuestion className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="flex min-w-0 flex-1 basis-48 flex-col">
                    <span className="truncate font-medium">{e.subject_hint ?? 'Sin asunto'}</span>
                    <span className="truncate text-sm text-muted-foreground">
                      {e.sender_domain ?? 'remitente desconocido'} · {formatDate(e.received_at)}
                    </span>
                  </div>
                  <div className="ml-auto flex gap-2">
                    <Button asChild variant="outline" size="sm">
                      <Link to={`/nuevo?correo=${e.id}`}>Registrar</Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => run(() => dismiss.mutateAsync(e.id))}
                      aria-label={`Descartar correo «${e.subject_hint ?? 'sin asunto'}»`}
                    >
                      Descartar
                    </Button>
                  </div>
                </div>
              ))}
            </Card>
          </section>
        )}
      </div>
    </>
  )
}
