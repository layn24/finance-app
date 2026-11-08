import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { accountKeys } from '@/features/accounts/api'
import { isNetworkError, queueTransaction } from '@/features/offline/sync'
import { supabase } from '@/lib/supabase'
import type { Enums, Tables, TablesInsert } from '@/types/database'

export type Transaction = Tables<'transactions'>
export type TxKind = Enums<'tx_kind'>
export type TxInput = Pick<
  TablesInsert<'transactions'>,
  | 'kind'
  | 'account_id'
  | 'to_account_id'
  | 'category_id'
  | 'amount_minor'
  | 'to_amount_minor'
  | 'currency'
  | 'occurred_at'
  | 'merchant'
  | 'note'
  | 'status'
>

const COLUMNS =
  'id, kind, account_id, to_account_id, category_id, amount_minor, to_amount_minor, currency, occurred_at, merchant, note, source, status, loan_payment_id' as const
export type TxRow = Pick<
  Transaction,
  | 'id'
  | 'kind'
  | 'account_id'
  | 'to_account_id'
  | 'category_id'
  | 'amount_minor'
  | 'to_amount_minor'
  | 'currency'
  | 'occurred_at'
  | 'merchant'
  | 'note'
  | 'source'
  | 'status'
> & {
  /** Set when the movement belongs to a loan payment (managed from Préstamos). */
  loan_payment_id?: string | null
}

export const PAGE_SIZE = 50

export interface TxFilters {
  q: string
  accountId: string
  categoryId: string
  kind: TxKind | ''
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (s: string) => UUID.test(s)

/**
 * Search text goes inside a PostgREST `or=(...)` expression: strip the characters that have
 * meaning there (and LIKE wildcards) so input can only ever be a literal substring.
 */
export function sanitizeSearch(q: string): string {
  return q
    .replace(/[%_*,()"'\\:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
}

export const txKeys = {
  all: ['transactions'] as const,
  list: (f: TxFilters, categoryMatches: string[]) =>
    ['transactions', 'list', f, categoryMatches] as const,
  detail: (id: string) => ['transactions', 'detail', id] as const,
}

/**
 * Paged list, newest first. `categoryMatches` = ids of categories whose name matches the
 * search text, so searching "super" also finds "Supermercado" movements without a merchant.
 */
export function useTransactions(filters: TxFilters, categoryMatches: string[]) {
  return useInfiniteQuery({
    queryKey: txKeys.list(filters, categoryMatches),
    initialPageParam: 0,
    getNextPageParam: (last: TxRow[], _all, offset: number) =>
      last.length === PAGE_SIZE ? offset + PAGE_SIZE : undefined,
    queryFn: async ({ pageParam }) => {
      let query = supabase
        .from('transactions')
        .select(COLUMNS)
        .neq('status', 'discarded')
        .order('occurred_at', { ascending: false })
        .order('created_at', { ascending: false })
        .range(pageParam, pageParam + PAGE_SIZE - 1)

      if (filters.kind) query = query.eq('kind', filters.kind)
      if (isUuid(filters.categoryId)) query = query.eq('category_id', filters.categoryId)
      if (isUuid(filters.accountId)) {
        query = query.or(`account_id.eq.${filters.accountId},to_account_id.eq.${filters.accountId}`)
      }
      const s = sanitizeSearch(filters.q)
      if (s.length >= 2) {
        const ids = categoryMatches.filter(isUuid)
        query = query.or(
          [
            `merchant.ilike.*${s}*`,
            `note.ilike.*${s}*`,
            ...(ids.length ? [`category_id.in.(${ids.join(',')})`] : []),
          ].join(','),
        )
      }
      const { data, error } = await query
      if (error) throw error
      return data
    },
  })
}

export function useTransaction(id: string | undefined) {
  return useQuery({
    queryKey: txKeys.detail(id ?? ''),
    enabled: Boolean(id && isUuid(id)),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('transactions')
        .select(COLUMNS)
        .eq('id', id ?? '')
        .maybeSingle()
      if (error) throw error
      return data
    },
  })
}

function useInvalidateTransactions() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: txKeys.all }),
      qc.invalidateQueries({ queryKey: accountKeys.balances }),
      qc.invalidateQueries({ queryKey: ['monthly-summary'] }),
      qc.invalidateQueries({ queryKey: ['budgets'] }),
    ])
}

export function useSaveTransaction() {
  const invalidate = useInvalidateTransactions()
  return useMutation({
    // Run even when offline: new movements go to the device queue, the rest show an error
    // (the default 'online' mode would leave the button spinning until reconnecting).
    networkMode: 'always',
    mutationFn: async ({
      id,
      input,
      allowQueue = false,
    }: {
      id?: string
      input: TxInput
      /** New manual movement: keep it on the device if there is no connection. */
      allowQueue?: boolean
    }): Promise<{ queued: boolean }> => {
      if (id) {
        const { error } = await supabase.from('transactions').update(input).eq('id', id)
        if (error) throw error
        return { queued: false }
      }
      // The id is generated here so a retry from the queue can never duplicate it.
      const newId = crypto.randomUUID()
      if (allowQueue && !navigator.onLine) {
        await queueTransaction(newId, input)
        return { queued: true }
      }
      const { error } = await supabase.from('transactions').insert({ ...input, id: newId })
      if (error && allowQueue && isNetworkError(error)) {
        await queueTransaction(newId, input)
        return { queued: true }
      }
      if (error) throw error
      return { queued: false }
    },
    onSuccess: (result) => (result.queued ? undefined : invalidate()),
  })
}

export function useDeleteTransaction() {
  const invalidate = useInvalidateTransactions()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('transactions').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

/** Deletes several movements at once (in chunks, to keep URLs short). RLS limits it to own rows. */
export function useDeleteTransactions() {
  const invalidate = useInvalidateTransactions()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      for (let i = 0; i < ids.length; i += 100) {
        const chunk = ids.slice(i, i + 100).filter(isUuid)
        const { error } = await supabase.from('transactions').delete().in('id', chunk)
        if (error) throw error
      }
    },
    onSuccess: invalidate,
  })
}
