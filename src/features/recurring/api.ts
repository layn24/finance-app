import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { formatDate } from '@/lib/dates'
import { invalidateMovements } from '@/lib/invalidateMovements'
import { queryClient } from '@/lib/queryClient'
import { supabase } from '@/lib/supabase'
import type { Enums, Tables, TablesInsert } from '@/types/database'

export type Recurring = Tables<'recurring_transactions'>
export type RecurrenceFreq = Enums<'recurrence_freq'>
export type RecurringInput = Pick<
  TablesInsert<'recurring_transactions'>,
  | 'kind'
  | 'account_id'
  | 'category_id'
  | 'amount_minor'
  | 'currency'
  | 'merchant'
  | 'note'
  | 'frequency'
  | 'start_date'
  | 'end_date'
  | 'auto_confirm'
  | 'active'
>

export const recurringKeys = { all: ['recurring'] as const }

export const FREQ_LABEL: Record<RecurrenceFreq, string> = {
  weekly: 'Cada semana',
  monthly: 'Cada mes',
  yearly: 'Cada año',
}

/** A calendar day (YYYY-MM-DD) as "5 ene 2027". */
export const formatDay = (day: string) => formatDate(`${day}T12:00:00-06:00`)

/** Computed by the database (generated column); typed nullable like any view column. */
export const nextDate = (r: Recurring): string => r.next_date ?? r.start_date

export function useRecurring() {
  return useQuery({
    queryKey: recurringKeys.all,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('recurring_transactions')
        .select('*')
        .order('active', { ascending: false })
        .order('next_date')
      if (error) throw error
      return data
    },
  })
}

/**
 * Creates the movements that are already due (the database job also does it every night).
 * Returns how many were created; refreshes every movement view when there are new ones.
 */
export async function generateDueRecurring(): Promise<number> {
  const { data, error } = await supabase.rpc('generate_recurring_transactions')
  if (error) throw error
  if (data > 0) {
    await Promise.all([
      invalidateMovements(queryClient),
      queryClient.invalidateQueries({ queryKey: recurringKeys.all }),
    ])
  }
  return data
}

export function useSaveRecurring() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: RecurringInput }) => {
      const { error } = id
        ? await supabase.from('recurring_transactions').update(input).eq('id', id)
        : await supabase.from('recurring_transactions').insert(input)
      if (error) throw error
      // A start date of today (or earlier) creates its movement right away.
      await generateDueRecurring().catch(() => 0)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: recurringKeys.all }),
  })
}

export function useDeleteRecurring() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('recurring_transactions').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: recurringKeys.all }),
  })
}
