import { useQuery } from '@tanstack/react-query'

import { addMonths, monthKey } from '@/lib/dates'
import { supabase } from '@/lib/supabase'

/** Movements per category over the last three months (any currency), from the summary view. */
export function useCategoryUsage() {
  const month = monthKey()
  const months = [month, addMonths(month, -1), addMonths(month, -2)]
  return useQuery({
    queryKey: ['category-usage', month],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_category_spend')
        .select('category_id, tx_count')
        .in('month', months)
      if (error) throw error
      const usage = new Map<string, number>()
      for (const row of data) {
        if (row.category_id)
          usage.set(row.category_id, (usage.get(row.category_id) ?? 0) + (row.tx_count ?? 0))
      }
      return usage
    },
  })
}
