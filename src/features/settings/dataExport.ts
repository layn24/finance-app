import { buildTransactionsCsv } from '@/features/summary/csv'
import { fetchAll } from '@/lib/fetchAll'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

type Tables = Database['public']['Tables']
/** `ingest_rate_limit` is a server counter: no user data and no access from the client. */
type ExportTable = Exclude<keyof Tables, 'ingest_rate_limit'>

/**
 * Every user table with a unique, append-friendly order for paging. The type makes a new
 * table without an entry here a compile error, so the export cannot become incomplete.
 */
const TABLE_ORDER: Record<ExportTable, readonly string[]> = {
  profiles: ['user_id'],
  accounts: ['created_at', 'id'],
  categories: ['created_at', 'id'],
  transactions: ['created_at', 'id'],
  budgets: ['created_at', 'id'],
  savings_goals: ['created_at', 'id'],
  savings_movements: ['created_at', 'id'],
  loans: ['created_at', 'id'],
  loan_payments: ['created_at', 'id'],
  merchant_rules: ['created_at', 'id'],
  recurring_transactions: ['created_at', 'id'],
  email_ingest_log: ['id'],
  exchange_rates: ['day'],
}

export const EXPORT_TABLES = Object.keys(TABLE_ORDER) as ExportTable[]

function fetchTable<T extends ExportTable>(table: T): Promise<Tables[T]['Row'][]> {
  return fetchAll<Tables[T]['Row']>((from, to) => {
    let query = supabase.from(table as ExportTable).select('*')
    for (const column of TABLE_ORDER[table]) query = query.order(column)
    return query.range(from, to) as unknown as PromiseLike<{
      data: Tables[T]['Row'][] | null
      error: unknown
    }>
  })
}

/** Full copy of the user's data (RLS limits it to their rows). Amounts stay in minor units. */
export async function buildFullExport(now: Date = new Date()): Promise<string> {
  const entries = await Promise.all(
    EXPORT_TABLES.map(async (table) => [table, await fetchTable(table)] as const),
  )
  return JSON.stringify(
    {
      app: 'finanzas-pwa',
      format: 1,
      exported_at: now.toISOString(),
      tables: Object.fromEntries(entries),
    },
    null,
    2,
  )
}

/** Every movement, oldest first, in the same columns as the monthly CSV. */
export async function buildAllTransactionsCsv(): Promise<string> {
  const [transactions, accounts, categories] = await Promise.all([
    fetchTable('transactions'),
    fetchTable('accounts'),
    fetchTable('categories'),
  ])
  const rows = transactions
    .filter((t) => t.status !== 'discarded')
    .sort((a, b) => Date.parse(a.occurred_at) - Date.parse(b.occurred_at))
  return buildTransactionsCsv(rows, accounts, categories)
}
