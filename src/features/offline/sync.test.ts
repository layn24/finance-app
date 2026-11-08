import type { TxInput } from '@/features/transactions/api'
import { refreshQueue, resetQueueForTests } from './queue'
import { flushQueue, isNetworkError, queueTransaction } from './sync'

const inserts: Record<string, unknown>[] = []
let nextErrors: ({ code?: string; message: string } | null)[] = []

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'user-1' } } } }),
    },
    from: () => ({
      insert: async (row: Record<string, unknown>) => {
        const error = nextErrors.shift() ?? null
        if (!error) inserts.push(row)
        return { error }
      },
    }),
  },
}))
vi.mock('@/lib/queryClient', () => ({ queryClient: { invalidateQueries: vi.fn() } }))

const input = (amount: number): TxInput => ({
  kind: 'expense',
  account_id: 'a1',
  to_account_id: null,
  category_id: 'c1',
  amount_minor: amount,
  to_amount_minor: null,
  currency: 'CRC',
  occurred_at: '2026-11-07T18:00:00.000Z',
  merchant: 'SODA',
  note: null,
})

const setOnline = (v: boolean) =>
  Object.defineProperty(navigator, 'onLine', { value: v, configurable: true })

beforeEach(() => {
  resetQueueForTests()
  inserts.length = 0
  nextErrors = []
  setOnline(true)
})

describe('offline queue', () => {
  it('sends queued movements in order, with their final id, and empties the queue', async () => {
    await queueTransaction('11111111-1111-4111-8111-111111111111', input(100))
    await queueTransaction('22222222-2222-4222-8222-222222222222', input(200))
    expect(await flushQueue()).toBe(2)
    expect(inserts.map((r) => [r.id, r.amount_minor])).toEqual([
      ['11111111-1111-4111-8111-111111111111', 100],
      ['22222222-2222-4222-8222-222222222222', 200],
    ])
    expect(await refreshQueue()).toEqual([])
  })

  it('a movement that already arrived (23505) is removed, never duplicated', async () => {
    await queueTransaction('11111111-1111-4111-8111-111111111111', input(100))
    nextErrors = [{ code: '23505', message: 'duplicate key' }]
    expect(await flushQueue()).toBe(1)
    expect(inserts).toHaveLength(0)
    expect(await refreshQueue()).toEqual([])
  })

  it('keeps everything when the connection fails, and stops trying', async () => {
    await queueTransaction('11111111-1111-4111-8111-111111111111', input(100))
    await queueTransaction('22222222-2222-4222-8222-222222222222', input(200))
    nextErrors = [{ message: 'TypeError: Failed to fetch' }]
    expect(await flushQueue()).toBe(0)
    expect(await refreshQueue()).toHaveLength(2)
  })

  it('a server rejection is flagged for the user and the rest still goes through', async () => {
    await queueTransaction('11111111-1111-4111-8111-111111111111', input(100))
    await queueTransaction('22222222-2222-4222-8222-222222222222', input(200))
    nextErrors = [{ code: '23503', message: 'fk' }]
    expect(await flushQueue()).toBe(1)
    const left = await refreshQueue()
    expect(left).toHaveLength(1)
    expect(left[0]?.error).toBe('La cuenta o la categoría ya no existe.')
  })

  it('does nothing while offline', async () => {
    await queueTransaction('11111111-1111-4111-8111-111111111111', input(100))
    setOnline(false)
    expect(await flushQueue()).toBe(0)
    expect(inserts).toHaveLength(0)
  })

  it('tells connection failures from server errors', () => {
    expect(isNetworkError(new TypeError('Failed to fetch'))).toBe(true)
    expect(isNetworkError({ message: 'TypeError: Load failed' })).toBe(true)
    expect(isNetworkError({ code: '23514', message: 'check violation' })).toBe(false)
  })
})
