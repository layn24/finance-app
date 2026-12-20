import { useQuery } from '@tanstack/react-query'

import { addMonths } from '@/lib/dates'
import { fetchAll } from '@/lib/fetchAll'
import type { Currency } from '@/lib/money'
import { supabase } from '@/lib/supabase'

/** UTC bounds of a Costa Rica month (UTC-6, no DST): [start, next month start). */
export function monthBounds(month: string): { from: string; to: string } {
  return {
    from: new Date(`${month}T00:00:00-06:00`).toISOString(),
    to: new Date(`${addMonths(month, 1)}T00:00:00-06:00`).toISOString(),
  }
}

export function useCategorySpend(month: string, currency: Currency) {
  return useQuery({
    queryKey: ['summary', 'categories', month, currency],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_category_spend')
        .select('category_id, spent_minor, tx_count')
        .eq('month', month)
        .eq('currency', currency)
      if (error) throw error
      return data
    },
  })
}

/** Daily totals of the selected month and the previous one (for the comparison). */
export function useDailySummary(month: string, currency: Currency) {
  return useQuery({
    queryKey: ['summary', 'daily', month, currency],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_daily_summary')
        .select('day, expense_minor, income_minor')
        .eq('currency', currency)
        .gte('day', addMonths(month, -1))
        .lt('day', addMonths(month, 1))
      if (error) throw error
      // View columns are typed nullable; grouped keys are never null in practice.
      return data.flatMap((r) => (r.day ? [{ ...r, day: r.day }] : []))
    },
  })
}

/** Monthly totals and budgets for the trend (months between `from` and `to`, inclusive). */
export function useTrendData(from: string, to: string, currency: Currency) {
  return useQuery({
    queryKey: ['summary', 'trend', from, to, currency],
    queryFn: async () => {
      const [monthly, budgets] = await Promise.all([
        supabase
          .from('v_monthly_summary')
          .select('month, expense_minor, income_minor')
          .eq('currency', currency)
          .gte('month', from)
          .lte('month', to),
        supabase
          .from('v_budget_progress')
          .select('month, budget_minor, carry_minor')
          .eq('currency', currency)
          .gte('month', from)
          .lte('month', to),
      ])
      if (monthly.error) throw monthly.error
      if (budgets.error) throw budgets.error
      return {
        monthly: monthly.data.flatMap((r) => (r.month ? [{ ...r, month: r.month }] : [])),
        budgets: budgets.data,
      }
    },
  })
}

const TX_COLUMNS =
  'id, kind, account_id, to_account_id, category_id, amount_minor, to_amount_minor, currency, occurred_at, merchant, note, source, status' as const

/** Latest movements of the month; only of `currency` when given (the Resumen's filter). */
export function useRecentTransactions(month: string, currency?: Currency, limit = 5) {
  const { from, to } = monthBounds(month)
  return useQuery({
    queryKey: ['transactions', 'recent', month, currency ?? 'all', limit],
    queryFn: async () => {
      let query = supabase
        .from('transactions')
        .select(TX_COLUMNS)
        .neq('status', 'discarded')
        .gte('occurred_at', from)
        .lt('occurred_at', to)
        .order('occurred_at', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(limit)
      if (currency) query = query.eq('currency', currency)
      const { data, error } = await query
      if (error) throw error
      return data
    },
  })
}

/** Every movement of the month for the CSV export (fetched on demand). */
export function fetchMonthTransactions(month: string) {
  const { from, to } = monthBounds(month)
  return fetchAll((first, last) =>
    supabase
      .from('transactions')
      .select(TX_COLUMNS)
      .neq('status', 'discarded')
      .gte('occurred_at', from)
      .lt('occurred_at', to)
      .order('occurred_at')
      .order('id')
      .range(first, last),
  )
}
