import { CloudOff, RotateCw, TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'

import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAccounts } from '@/features/accounts/api'
import { useCategories } from '@/features/categories/api'
import { formatDate } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { enqueue, removeQueued, useQueuedTransactions } from './queue'
import { flushQueue, useOnline } from './sync'

/** "Por enviar": movements saved on the device that the server hasn't received yet. */
export function QueuedSection() {
  const queued = useQueuedTransactions()
  const online = useOnline()
  const accounts = useAccounts()
  const categories = useCategories()
  const [busy, setBusy] = useState(false)
  const [discard, setDiscard] = useState<{ id: string; title: string } | null>(null)
  if (queued.length === 0) return null

  const accountName = (id: string | null | undefined) =>
    accounts.data?.find((a) => a.id === id)?.name
  const categoryName = (id: string | null | undefined) =>
    categories.data?.find((c) => c.id === id)?.name

  const retry = async () => {
    setBusy(true)
    try {
      // Give rejected items another chance (e.g. after recreating an account).
      for (const item of queued) if (item.error) await enqueue({ ...item, error: undefined })
      await flushQueue()
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="queued-title" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 id="queued-title" className="text-sm font-medium text-muted-foreground">
          Por enviar ({queued.length})
        </h2>
        {online && (
          <Button variant="ghost" size="sm" onClick={() => void retry()} disabled={busy}>
            <RotateCw className={cn(busy && 'animate-spin')} aria-hidden /> Enviar ahora
          </Button>
        )}
      </div>
      <p className="px-1 text-sm text-muted-foreground">
        Guardados en este teléfono. Aún no cuentan en saldos ni presupuestos.
      </p>
      <Card className="divide-y overflow-hidden">
        {queued.map((item) => {
          const { input } = item
          const title =
            input.merchant ??
            categoryName(input.category_id) ??
            (input.kind === 'income'
              ? 'Ingreso'
              : input.kind === 'transfer'
                ? 'Transferencia'
                : 'Gasto')
          return (
            <div key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              {item.error ? (
                <TriangleAlert className="size-5 shrink-0 text-destructive" aria-hidden />
              ) : (
                <CloudOff className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              )}
              <div className="flex min-w-0 flex-1 basis-40 flex-col">
                <span className="truncate font-medium">{title}</span>
                <span
                  className={cn(
                    'truncate text-sm',
                    item.error ? 'text-destructive' : 'text-muted-foreground',
                  )}
                >
                  {item.error ??
                    [formatDate(input.occurred_at ?? item.queuedAt), accountName(input.account_id)]
                      .filter(Boolean)
                      .join(' · ')}
                </span>
              </div>
              <span
                className={cn(
                  'tabular shrink-0 font-semibold',
                  input.kind === 'expense' && 'text-expense',
                  input.kind === 'income' && 'text-income',
                )}
              >
                {input.kind === 'expense' ? '−' : input.kind === 'income' ? '+' : ''}
                {formatMoney(input.amount_minor, input.currency)}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Descartar ${title} (no se enviará)`}
                onClick={() => setDiscard({ id: item.id, title })}
              >
                <X aria-hidden />
              </Button>
            </div>
          )
        })}
      </Card>
      <ConfirmDialog
        open={discard !== null}
        title="¿Descartar este movimiento?"
        description={`«${discard?.title ?? ''}» no se ha enviado y se borrará de este teléfono.`}
        confirmLabel="Descartar"
        destructive
        onCancel={() => setDiscard(null)}
        onConfirm={() => {
          if (discard) void removeQueued(discard.id)
          setDiscard(null)
        }}
      />
    </section>
  )
}
