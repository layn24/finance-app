import { z } from 'zod'

import { dayKeyToOccurredAt, toLocalDateKey } from '@/lib/dates'
import { parseMoneyInput, type Currency } from '@/lib/money'
import type { TxInput, TxKind, TxRow } from './api'

export interface AccountRef {
  id: string
  currency: Currency
}

export interface TxFormValues {
  kind: TxKind
  amount: string
  accountId: string
  toAccountId: string
  toAmount: string
  categoryId: string
  date: string
  merchant: string
  note: string
}

const positive = (s: string, currency: Currency) => {
  const v = parseMoneyInput(s, currency)
  return v !== null && v > 0 ? v : null
}

/** Validation depends on the accounts (currencies) and today's date, so it is built per render. */
export function makeTxSchema(accounts: AccountRef[], today: string) {
  const byId = new Map(accounts.map((a) => [a.id, a]))
  return z
    .object({
      kind: z.enum(['expense', 'income', 'transfer']),
      amount: z.string(),
      accountId: z.string(),
      toAccountId: z.string(),
      toAmount: z.string(),
      categoryId: z.string(),
      date: z.string(),
      merchant: z.string().max(120, 'Máximo 120 caracteres.'),
      note: z.string().max(500, 'Máximo 500 caracteres.'),
    })
    .superRefine((v, ctx) => {
      const from = byId.get(v.accountId)
      if (!from) ctx.addIssue({ code: 'custom', path: ['accountId'], message: 'Elige una cuenta.' })
      if (positive(v.amount, from?.currency ?? 'CRC') === null)
        ctx.addIssue({
          code: 'custom',
          path: ['amount'],
          message: 'Ingresa un monto mayor que cero.',
        })
      if (v.kind !== 'transfer' && !v.categoryId)
        ctx.addIssue({ code: 'custom', path: ['categoryId'], message: 'Elige una categoría.' })
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date))
        ctx.addIssue({ code: 'custom', path: ['date'], message: 'Fecha no válida.' })
      else if (v.date > today)
        ctx.addIssue({ code: 'custom', path: ['date'], message: 'La fecha no puede ser futura.' })

      if (v.kind === 'transfer') {
        const to = byId.get(v.toAccountId)
        if (!to)
          ctx.addIssue({
            code: 'custom',
            path: ['toAccountId'],
            message: 'Elige la cuenta destino.',
          })
        else if (to.id === v.accountId)
          ctx.addIssue({ code: 'custom', path: ['toAccountId'], message: 'Debe ser otra cuenta.' })
        else if (
          from &&
          to.currency !== from.currency &&
          positive(v.toAmount, to.currency) === null
        )
          ctx.addIssue({
            code: 'custom',
            path: ['toAmount'],
            message: `Ingresa cuánto se acreditó en ${to.currency}.`,
          })
      }
    })
}

/** Form values → row to insert/update. Amounts in minor units; currency = account's. */
export function toTxInput(
  v: TxFormValues,
  accounts: AccountRef[],
  opts: { now?: Date; original?: Pick<TxRow, 'occurred_at'> } = {},
): TxInput {
  const byId = new Map(accounts.map((a) => [a.id, a]))
  const from = byId.get(v.accountId)
  if (!from) throw new Error('unknown account')
  const isTransfer = v.kind === 'transfer'
  const to = isTransfer ? byId.get(v.toAccountId) : undefined
  const crossCurrency = Boolean(to && to.currency !== from.currency)
  const amountMinor = parseMoneyInput(v.amount, from.currency)
  if (amountMinor === null) throw new Error('invalid amount')

  // Editing without changing the day keeps the exact original timestamp.
  const occurredAt =
    opts.original && toLocalDateKey(opts.original.occurred_at) === v.date
      ? opts.original.occurred_at
      : dayKeyToOccurredAt(v.date, opts.now)

  return {
    kind: v.kind,
    account_id: from.id,
    to_account_id: to?.id ?? null,
    category_id: isTransfer || !v.categoryId ? null : v.categoryId,
    amount_minor: amountMinor,
    to_amount_minor: crossCurrency && to ? parseMoneyInput(v.toAmount, to.currency) : null,
    currency: from.currency,
    occurred_at: occurredAt,
    merchant: v.merchant.trim() || null,
    note: v.note.trim() || null,
  }
}
