import { ArrowLeftRight } from 'lucide-react'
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
}

export function TransactionRow({ tx, accounts, categories }: Props) {
  const category = tx.category_id ? categories.get(tx.category_id) : undefined
  const from = tx.account_id ? accounts.get(tx.account_id) : undefined
  const to = tx.to_account_id ? accounts.get(tx.to_account_id) : undefined
  const isTransfer = tx.kind === 'transfer'

  const title = isTransfer
    ? tx.merchant || 'Transferencia'
    : tx.merchant || category?.name || (tx.kind === 'income' ? 'Ingreso' : 'Gasto')
  const subtitle = isTransfer
    ? `${from?.name ?? '—'} → ${to?.name ?? '—'}`
    : [tx.merchant ? category?.name : null, from?.name].filter(Boolean).join(' · ') ||
      'Sin categoría'

  const sign = tx.kind === 'expense' ? '−' : tx.kind === 'income' ? '+' : ''
  const amount = `${sign}${formatMoney(tx.amount_minor, tx.currency)}`

  return (
    <Link
      to={`/movimientos/${tx.id}`}
      className="flex min-h-16 items-center gap-3 px-4 py-2 hover:bg-secondary"
    >
      {isTransfer ? (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
          <ArrowLeftRight className="size-5" aria-hidden />
        </span>
      ) : (
        <CategoryIcon icon={category?.icon} color={category?.color} />
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium">{title}</span>
        <span className="truncate text-sm text-muted-foreground">{subtitle}</span>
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
    </Link>
  )
}
