import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { supabase } from '@/lib/supabase'
import type { Tables, TablesInsert } from '@/types/database'

export type MerchantRule = Tables<'merchant_rules'>
export type RuleInput = Pick<
  TablesInsert<'merchant_rules'>,
  'pattern' | 'category_id' | 'account_id' | 'auto_confirm' | 'priority'
>

export const ruleKeys = { all: ['merchant-rules'] as const }

export function useRules() {
  return useQuery({
    queryKey: ruleKeys.all,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('merchant_rules')
        .select('*')
        .order('priority')
        .order('pattern')
      if (error) throw error
      return data
    },
  })
}

export function useSaveRule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: RuleInput }) => {
      const { error } = id
        ? await supabase.from('merchant_rules').update(input).eq('id', id)
        : await supabase.from('merchant_rules').insert(input)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ruleKeys.all }),
  })
}

export function useDeleteRule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('merchant_rules').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ruleKeys.all }),
  })
}
