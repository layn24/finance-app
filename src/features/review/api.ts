import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { supabase } from '@/lib/supabase'
import type { Tables } from '@/types/database'

export type IngestLogEntry = Tables<'email_ingest_log'>
export type UnparsedEmail = Pick<
  IngestLogEntry,
  | 'id'
  | 'received_at'
  | 'sender_domain'
  | 'subject_hint'
  | 'original_amount_minor'
  | 'original_currency'
  | 'merchant'
  | 'occurred_at'
  | 'card_last4'
>

const TX_COLUMNS =
  'id, kind, account_id, to_account_id, category_id, amount_minor, to_amount_minor, currency, occurred_at, merchant, note, source, status' as const

export const reviewKeys = {
  all: ['review'] as const,
  pending: ['review', 'pending'] as const,
  unparsed: ['review', 'unparsed'] as const,
  log: ['review', 'log'] as const,
}

/** Movements imported from email waiting for confirmation. */
export function usePendingTransactions() {
  return useQuery({
    queryKey: reviewKeys.pending,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('transactions')
        .select(TX_COLUMNS)
        .eq('status', 'pending_review')
        .order('occurred_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

const UNPARSED_COLUMNS =
  'id, received_at, sender_domain, subject_hint, original_amount_minor, original_currency, merchant, occurred_at, card_last4' as const

/**
 * Emails not turned into a movement, not dismissed yet: unrecognized ones (domain + subject
 * hint only) and purchases in another currency (original amount as a reference).
 */
export function useUnparsedEmails(enabled = true) {
  return useQuery({
    queryKey: reviewKeys.unparsed,
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('email_ingest_log')
        .select(UNPARSED_COLUMNS)
        .eq('result', 'unparsed')
        .is('dismissed_at', null)
        .order('received_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

/** Total items in "Por revisar" (for Home and the menu). */
export function useReviewCount(): number {
  const pending = usePendingTransactions()
  const unparsed = useUnparsedEmails()
  return (pending.data?.length ?? 0) + (unparsed.data?.length ?? 0)
}

/** Latest ingest log entries and the last sync, for Ajustes → Gmail. */
export function useIngestLog(limit = 20) {
  return useQuery({
    queryKey: [...reviewKeys.log, limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('email_ingest_log')
        .select('id, received_at, sender_domain, parser_id, result, error')
        .order('received_at', { ascending: false })
        .limit(limit)
      if (error) throw error
      return data
    },
  })
}

function useInvalidateAfterReview() {
  const qc = useQueryClient()
  return () =>
    Promise.all(
      [
        reviewKeys.all,
        ['transactions'],
        ['account-balances'],
        ['monthly-summary'],
        ['budgets'],
        ['summary'],
      ].map((queryKey) => qc.invalidateQueries({ queryKey })),
    )
}

export function useSetTransactionStatus() {
  const invalidate = useInvalidateAfterReview()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'confirmed' | 'discarded' }) => {
      const { error } = await supabase.from('transactions').update({ status }).eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useDismissEmail() {
  const invalidate = useInvalidateAfterReview()
  return useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase
        .from('email_ingest_log')
        .update({ dismissed_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}
