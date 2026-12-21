import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'

import { invalidateMovements } from './invalidateMovements'

describe('invalidateMovements', () => {
  it('marks every view of movements stale, including Por revisar and Resumen', async () => {
    const qc = new QueryClient()
    const keys = [
      ['transactions', 'recent', '2026-12', 'all', 5],
      ['transactions', 'list', {}, []],
      ['review', 'pending'],
      ['review', 'unparsed'],
      ['account-balances'],
      ['monthly-summary', '2026-12'],
      ['budgets', 'month', '2026-12'],
      ['summary', 'categories', '2026-12', 'CRC'],
      ['category-usage', '2026-12'],
    ]
    for (const key of keys) qc.setQueryData(key, [])
    qc.setQueryData(['loans', 'list'], [])

    await invalidateMovements(qc)

    for (const key of keys) expect(qc.getQueryState(key)?.isInvalidated, String(key)).toBe(true)
    expect(qc.getQueryState(['loans', 'list'])?.isInvalidated).toBe(false)
  })
})
