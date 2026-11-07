import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { supabase } from '@/lib/supabase'
import type { Tables, TablesInsert } from '@/types/database'

export type GoalProgress = Tables<'v_savings_progress'>
export type SavingsMovement = Tables<'savings_movements'>
export type GoalInput = Pick<
  TablesInsert<'savings_goals'>,
  | 'name'
  | 'target_minor'
  | 'currency'
  | 'target_date'
  | 'account_id'
  | 'icon'
  | 'color'
  | 'archived'
>
export type MovementInput = Pick<
  TablesInsert<'savings_movements'>,
  'goal_id' | 'amount_minor' | 'occurred_at' | 'note'
>

export const savingsKeys = {
  all: ['savings'] as const,
  goals: ['savings', 'goals'] as const,
  movements: (goalId: string) => ['savings', 'movements', goalId] as const,
}

export function useSavingsGoals() {
  return useQuery({
    queryKey: savingsKeys.goals,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_savings_progress')
        .select('*')
        .order('archived')
        .order('created_at')
      if (error) throw error
      return data
    },
  })
}

export function useGoalMovements(goalId: string | undefined) {
  return useQuery({
    queryKey: savingsKeys.movements(goalId ?? ''),
    enabled: Boolean(goalId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('savings_movements')
        .select('*')
        .eq('goal_id', goalId ?? '')
        .order('occurred_at', { ascending: false })
        .order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

function useInvalidateSavings() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: savingsKeys.all })
}

/** Returns the goal id (new or existing). */
export function useSaveGoal() {
  const invalidate = useInvalidateSavings()
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: GoalInput }) => {
      if (id) {
        const { error } = await supabase.from('savings_goals').update(input).eq('id', id)
        if (error) throw error
        return id
      }
      const { data, error } = await supabase
        .from('savings_goals')
        .insert(input)
        .select('id')
        .single()
      if (error) throw error
      return data.id
    },
    onSuccess: invalidate,
  })
}

export function useDeleteGoal() {
  const invalidate = useInvalidateSavings()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('savings_goals').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useAddMovement() {
  const invalidate = useInvalidateSavings()
  return useMutation({
    mutationFn: async (input: MovementInput) => {
      const { error } = await supabase.from('savings_movements').insert(input)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useUpdateMovement() {
  const invalidate = useInvalidateSavings()
  return useMutation({
    mutationFn: async ({
      id,
      input,
    }: {
      id: string
      input: Pick<MovementInput, 'amount_minor' | 'occurred_at' | 'note'>
    }) => {
      const { error } = await supabase.from('savings_movements').update(input).eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useDeleteMovement() {
  const invalidate = useInvalidateSavings()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('savings_movements').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

/** 23514 from the balance trigger: the operation would leave the goal below zero. */
export const isNegativeBalanceError = (e: unknown) =>
  (e as { code?: string } | null)?.code === '23514'
