import { sanitizeSearch } from './api'
import { makeTxSchema, toTxInput, type AccountRef, type TxFormValues } from './txForm'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

const accounts: AccountRef[] = [
  { id: 'crc-1', currency: 'CRC' },
  { id: 'crc-2', currency: 'CRC' },
  { id: 'usd-1', currency: 'USD' },
]
const today = '2026-11-07'
const now = new Date('2026-11-07T20:00:00Z')

const base: TxFormValues = {
  kind: 'expense',
  amount: '15 000',
  accountId: 'crc-1',
  toAccountId: '',
  toAmount: '',
  categoryId: 'cat-1',
  date: today,
  merchant: '  Automercado ',
  note: '',
}

function errors(v: Partial<TxFormValues>) {
  const r = makeTxSchema(accounts, today).safeParse({ ...base, ...v })
  return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message]))
}

describe('makeTxSchema', () => {
  it('accepts a valid expense', () => {
    expect(errors({})).toEqual({})
  })

  it('rejects zero, negative and malformed amounts', () => {
    expect(errors({ amount: '0' })).toHaveProperty('amount')
    expect(errors({ amount: '-500' })).toHaveProperty('amount')
    expect(errors({ amount: '12,3456' })).toHaveProperty('amount') // too many decimals
    expect(errors({ amount: '1.2.3' })).toHaveProperty('amount')
    expect(errors({ amount: 'abc' })).toHaveProperty('amount')
  })

  it('requires an account and rejects future dates', () => {
    expect(errors({ accountId: '' })).toHaveProperty('accountId')
    expect(errors({ date: '2026-11-08' })).toHaveProperty('date')
  })

  it('validates transfers', () => {
    expect(errors({ kind: 'transfer' })).toHaveProperty('toAccountId')
    expect(errors({ kind: 'transfer', toAccountId: 'crc-1' })).toHaveProperty('toAccountId')
    expect(errors({ kind: 'transfer', toAccountId: 'crc-2' })).toEqual({})
    expect(errors({ kind: 'transfer', toAccountId: 'usd-1' })).toHaveProperty('toAmount')
    expect(errors({ kind: 'transfer', toAccountId: 'usd-1', toAmount: '29,50' })).toEqual({})
  })
})

describe('toTxInput', () => {
  it('converts amounts to minor units with the account currency', () => {
    const input = toTxInput(base, accounts, { now })
    expect(input).toMatchObject({
      kind: 'expense',
      account_id: 'crc-1',
      to_account_id: null,
      category_id: 'cat-1',
      amount_minor: 1500000,
      to_amount_minor: null,
      currency: 'CRC',
      occurred_at: now.toISOString(),
      merchant: 'Automercado',
      note: null,
    })
  })

  it('handles decimals without float errors', () => {
    expect(toTxInput({ ...base, amount: '0,1' }, accounts).amount_minor).toBe(10)
    expect(toTxInput({ ...base, amount: '1.234,56' }, accounts).amount_minor).toBe(123456)
    expect(toTxInput({ ...base, amount: '19.99', accountId: 'usd-1' }, accounts)).toMatchObject({
      amount_minor: 1999,
      currency: 'USD',
    })
  })

  it('drops the category on transfers and keeps the received amount only across currencies', () => {
    const same = toTxInput(
      { ...base, kind: 'transfer', toAccountId: 'crc-2', toAmount: '999' },
      accounts,
    )
    expect(same).toMatchObject({ category_id: null, to_account_id: 'crc-2', to_amount_minor: null })

    const cross = toTxInput(
      { ...base, kind: 'transfer', amount: '52 000', toAccountId: 'usd-1', toAmount: '100' },
      accounts,
    )
    expect(cross).toMatchObject({ amount_minor: 5200000, currency: 'CRC', to_amount_minor: 10000 })
  })

  it('ignores the destination account when the kind is not transfer', () => {
    expect(toTxInput({ ...base, toAccountId: 'crc-2' }, accounts).to_account_id).toBeNull()
  })

  it('keeps the original timestamp when the day is unchanged and uses local noon otherwise', () => {
    const original = { occurred_at: '2026-11-03T15:42:10.000Z' }
    expect(
      toTxInput({ ...base, date: '2026-11-03' }, accounts, { now, original }).occurred_at,
    ).toBe(original.occurred_at)
    expect(
      toTxInput({ ...base, date: '2026-11-04' }, accounts, { now, original }).occurred_at,
    ).toBe('2026-11-04T18:00:00.000Z')
  })
})

describe('sanitizeSearch', () => {
  it('removes PostgREST and LIKE metacharacters', () => {
    expect(sanitizeSearch(' super,(x)*%_"\'\\: ')).toBe('super x')
    expect(sanitizeSearch('auto.mercado')).toBe('auto.mercado')
    expect(sanitizeSearch('a'.repeat(100))).toHaveLength(60)
  })
})
