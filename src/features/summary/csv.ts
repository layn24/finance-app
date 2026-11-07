import { toLocalDateKey } from '@/lib/dates'
import type { Currency } from '@/lib/money'
import { minorToDecimal, toCsv } from './summary'

interface TxLike {
  kind: 'expense' | 'income' | 'transfer'
  account_id: string | null
  to_account_id: string | null
  category_id: string | null
  amount_minor: number
  currency: Currency
  occurred_at: string
  merchant: string | null
  note: string | null
  status: string
}

const KIND: Record<TxLike['kind'], string> = {
  expense: 'Gasto',
  income: 'Ingreso',
  transfer: 'Transferencia',
}
const STATUS: Record<string, string> = { confirmed: 'Confirmado', pending_review: 'Por revisar' }

/** CSV of a month's movements. Expenses are negative so a spreadsheet SUM gives the balance. */
export function buildMonthCsv(
  rows: TxLike[],
  accounts: { id: string; name: string }[],
  categories: { id: string; name: string }[],
): string {
  const account = new Map(accounts.map((a) => [a.id, a.name]))
  const category = new Map(categories.map((c) => [c.id, c.name]))
  return toCsv(
    [
      'Fecha',
      'Tipo',
      'Monto',
      'Moneda',
      'Cuenta',
      'Cuenta destino',
      'Categoría',
      'Comercio',
      'Nota',
      'Estado',
    ],
    rows.map((t) => [
      { value: toLocalDateKey(t.occurred_at) },
      { value: KIND[t.kind] },
      {
        value: minorToDecimal(t.kind === 'expense' ? -t.amount_minor : t.amount_minor),
        numeric: true,
      },
      { value: t.currency },
      { value: (t.account_id && account.get(t.account_id)) ?? '' },
      { value: (t.to_account_id && account.get(t.to_account_id)) ?? '' },
      { value: (t.category_id && category.get(t.category_id)) ?? '' },
      { value: t.merchant ?? '' },
      { value: t.note ?? '' },
      { value: STATUS[t.status] ?? t.status },
    ]),
  )
}
