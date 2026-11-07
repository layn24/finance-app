import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { supabase } from '@/lib/supabase'
import type { Enums, Tables, TablesInsert } from '@/types/database'

export type Category = Tables<'categories'>
export type CategoryKind = Enums<'category_kind'>
export type CategoryInput = Pick<
  TablesInsert<'categories'>,
  'name' | 'kind' | 'icon' | 'color' | 'archived'
>

export const categoryKeys = { all: ['categories'] as const }

export function useCategories() {
  return useQuery({
    queryKey: categoryKeys.all,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('archived')
        .order('name')
      if (error) throw error
      return data
    },
  })
}

export function useSaveCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: CategoryInput }) => {
      const { error } = id
        ? await supabase.from('categories').update(input).eq('id', id)
        : await supabase.from('categories').insert(input)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: categoryKeys.all }),
  })
}

export function useDeleteCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('categories').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: categoryKeys.all }),
        // Movements keep existing but lose their category (on delete set null).
        qc.invalidateQueries({ queryKey: ['transactions'] }),
        // Its budgets are deleted (on delete cascade).
        qc.invalidateQueries({ queryKey: ['budgets'] }),
      ]),
  })
}

/** Creates the suggested categories (idempotent; runs with the user's own RLS). */
export function useSeedCategories() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('seed_default_categories')
      if (error) throw error
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: categoryKeys.all }),
  })
}
