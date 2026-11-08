import { ArrowLeftRight, Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import type { Account } from '@/features/accounts/api'
import type { Category } from '@/features/categories/api'
import { CategoryIcon } from '@/features/categories/CategoryIcon'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import type { TxRow } from './api'

interface Props {
  tx: TxRow
  accounts: Map<string, Account>
  categories: Map<string, Category>
  /** Selection mode (bulk delete): the row toggles instead of opening the movement. */
  selection?: { selected: boolean; onToggle: () => void }
}

const ROW = 'flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left transition-colors'

export function TransactionRow({ tx, accounts, categories, selection }: Props) {
  const category = tx.category_id ? categories.get(tx.category_id) : undefined
  const from = tx.account_id ? accounts.get(tx.account_id) : undefined
  const to = tx.to_account_id ? accounts.get(tx.to_account_id) : undefined
  const isTransfer = tx.kind === 'transfer'
  const loanPayment = Boolean(tx.loan_payment_id)

  const title = isTransfer
    ? tx.merchant || 'Transferencia'
    : tx.merchant || category?.name || (tx.kind === 'income' ? 'Ingreso' : 'Gasto')
  const subtitle = isTransfer
    ? `${from?.name ?? '—'} → ${to?.name ?? '—'}`
    : [tx.merchant ? category?.name : null, from?.name].filter(Boolean).join(' · ') ||
      'Sin categoría'

  const sign = tx.kind === 'expense' ? '−' : tx.kind === 'income' ? '+' : ''
  const amount = `${sign}${formatMoney(tx.amount_minor, tx.currency)}`

  const body: ReactNode = (
    <>
      {isTransfer ? (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
          <ArrowLeftRight className="size-5" aria-hidden />
        </span>
      ) : (
        <CategoryIcon icon={category?.icon} color={category?.color} />
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium">{title}</span>
        <span className="truncate text-sm text-muted-foreground">
          {selection && loanPayment ? 'Pago de préstamo: se elimina desde Préstamos' : subtitle}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        <span
          className={cn(
            'tabular font-semibold',
            tx.kind === 'expense' && 'text-expense',
            tx.kind === 'income' && 'text-income',
          )}
        >
          {amount}
        </span>
        {tx.status === 'pending_review' && (
          <span className="rounded-full bg-amber-100 px-2 text-xs font-medium text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
            Por revisar
          </span>
        )}
      </span>
    </>
  )

  if (selection) {
    // Loan payments keep their schedule consistent: they are removed from the loan itself.
    const disabled = loanPayment
    return (
      <button
        type="button"
        role="checkbox"
        aria-checked={selection.selected}
        aria-label={`${title}, ${amount}`}
        disabled={disabled}
        onClick={selection.onToggle}
        className={cn(
          ROW,
          'disabled:cursor-not-allowed disabled:opacity-60',
          selection.selected ? 'bg-accent' : 'enabled:hover:bg-secondary',
        )}
      >
        <span
          aria-hidden
          className={cn(
            'flex size-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors',
            selection.selected
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-muted-foreground/50 bg-card',
          )}
        >
          {selection.selected && (
            <Check className="size-4 motion-safe:animate-in motion-safe:zoom-in-50" />
          )}
        </span>
        {body}
      </button>
    )
  }

  return (
    <Link to={`/movimientos/${tx.id}`} className={cn(ROW, 'hover:bg-secondary')}>
      {body}
    </Link>
  )
}
