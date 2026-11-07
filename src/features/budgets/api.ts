import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { addMonths } from '@/lib/dates'
import { supabase } from '@/lib/supabase'
import type { Tables, TablesInsert } from '@/types/database'

export type BudgetProgress = Tables<'v_budget_progress'>
export type BudgetInput = Pick<
  TablesInsert<'budgets'>,
  'category_id' | 'month' | 'amount_minor' | 'currency' | 'rollover'
>

export const budgetKeys = {
  all: ['budgets'] as const,
  month: (month: string) => ['budgets', 'progress', month] as const,
}

/** Budgets of a month with spent and carried-over amounts (v_budget_progress). */
export function useBudgetProgress(month: string) {
  return useQuery({
    queryKey: budgetKeys.month(month),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_budget_progress')
        .select('*')
        .eq('month', month)
      if (error) throw error
      return data
    },
  })
}

function useInvalidateBudgets() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: budgetKeys.all })
}

export function useSaveBudget() {
  const invalidate = useInvalidateBudgets()
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: BudgetInput }) => {
      const { error } = id
        ? await supabase
            .from('budgets')
            .update({ amount_minor: input.amount_minor, rollover: input.rollover })
            .eq('id', id)
        : await supabase.from('budgets').insert(input)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useDeleteBudget() {
  const invalidate = useInvalidateBudgets()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('budgets').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

/** Copies last month's budgets into `month`, skipping categories that already have one. */
export function useCopyPreviousMonth(month: string) {
  const invalidate = useInvalidateBudgets()
  return useMutation({
    mutationFn: async () => {
      const { data: prev, error } = await supabase
        .from('budgets')
        .select('category_id, amount_minor, currency, rollover')
        .eq('month', addMonths(month, -1))
      if (error) throw error
      if (prev.length === 0) return 0
      const { error: upsertError } = await supabase.from('budgets').upsert(
        prev.map((b) => ({ ...b, month })),
        { onConflict: 'user_id,category_id,month,currency', ignoreDuplicates: true },
      )
      if (upsertError) throw upsertError
      return prev.length
    },
    onSuccess: invalidate,
  })
}

/** "category:currency" keys of last month's budgets (to offer copying the missing ones). */
export function usePreviousMonthKeys(month: string) {
  return useQuery({
    queryKey: ['budgets', 'keys', addMonths(month, -1)],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('budgets')
        .select('category_id, currency')
        .eq('month', addMonths(month, -1))
      if (error) throw error
      return data.map((b) => `${b.category_id}:${b.currency}`)
    },
  })
}
