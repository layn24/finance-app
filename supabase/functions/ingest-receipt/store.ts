import { createClient } from '@supabase/supabase-js'

import type { IngestStore } from './handler.ts'

/**
 * Supabase-backed store. Uses the service role (injected by the Edge runtime, never in the
 * frontend) but every query is pinned to OWNER_USER_ID, and it only writes to `transactions`
 * and `email_ingest_log`.
 */
export function supabaseStore(
  url: string,
  serviceRoleKey: string,
  ownerUserId: string,
): IngestStore {
  const db = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  return {
    async rateHit() {
      const { data, error } = await db.rpc('ingest_rate_hit')
      if (error) throw error
      return Number(data)
    },

    async alreadySeen(hash) {
      const [tx, log] = await Promise.all([
        db
          .from('transactions')
          .select('id', { head: true, count: 'exact' })
          .eq('user_id', ownerUserId)
          .eq('message_id_hash', hash),
        db
          .from('email_ingest_log')
          .select('id', { head: true, count: 'exact' })
          .eq('user_id', ownerUserId)
          .eq('message_id_hash', hash)
          .in('result', ['created', 'unparsed']),
      ])
      if (tx.error) throw tx.error
      if (log.error) throw log.error
      return (tx.count ?? 0) > 0 || (log.count ?? 0) > 0
    },

    async rules() {
      const { data, error } = await db
        .from('merchant_rules')
        .select('pattern, category_id, account_id, auto_confirm, priority')
        .eq('user_id', ownerUserId)
      if (error) throw error
      return data
    },

    async accounts() {
      const { data, error } = await db
        .from('accounts')
        .select('id, currency, card_last4, archived')
        .eq('user_id', ownerUserId)
      if (error) throw error
      return data
    },

    async insertTransaction(tx) {
      const { data, error } = await db
        .from('transactions')
        .insert({ ...tx, user_id: ownerUserId, source: 'email' })
        .select('id')
        .single()
      if (error?.code === '23505') return null // same email imported concurrently
      if (error) throw error
      return data.id as string
    },

    async log(entry) {
      const { error } = await db.from('email_ingest_log').insert({ ...entry, user_id: ownerUserId })
      if (error) throw error
    },
  }
}
