import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Banknote,
  CreditCard,
  Landmark,
  PiggyBank,
  Smartphone,
  type LucideIcon,
} from 'lucide-react'

import { supabase } from '@/lib/supabase'
import type { Enums, Tables, TablesInsert } from '@/types/database'

export type Account = Tables<'accounts'>
export type AccountKind = Enums<'account_kind'>
export type AccountInput = Pick<
  TablesInsert<'accounts'>,
  'name' | 'kind' | 'currency' | 'opening_balance_minor' | 'card_last4' | 'color' | 'archived'
>

interface AccountKindMeta {
  value: AccountKind
  label: string
  icon: LucideIcon
}

const DEFAULT_KIND: AccountKindMeta = {
  value: 'checking',
  label: 'Cuenta bancaria',
  icon: Landmark,
}

export const ACCOUNT_KINDS: AccountKindMeta[] = [
  DEFAULT_KIND,
  { value: 'savings', label: 'Ahorros', icon: PiggyBank },
  { value: 'credit_card', label: 'Tarjeta de crédito', icon: CreditCard },
  { value: 'cash', label: 'Efectivo', icon: Banknote },
  { value: 'digital_wallet', label: 'Billetera digital', icon: Smartphone },
]

export const accountKindMeta = (kind: AccountKind) =>
  ACCOUNT_KINDS.find((k) => k.value === kind) ?? DEFAULT_KIND

export const accountKeys = {
  all: ['accounts'] as const,
  balances: ['account-balances'] as const,
}

export function useAccounts() {
  return useQuery({
    queryKey: accountKeys.all,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('accounts')
        .select('*')
        .order('archived')
        .order('name')
      if (error) throw error
      return data
    },
  })
}

/** account_id → current balance (minor units, account currency). */
export function useAccountBalances() {
  return useQuery({
    queryKey: accountKeys.balances,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_account_balances')
        .select('account_id, balance_minor')
      if (error) throw error
      return new Map(data.map((r) => [r.account_id, r.balance_minor ?? 0]))
    },
  })
}

function useInvalidateAccounts() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: accountKeys.all }),
      qc.invalidateQueries({ queryKey: accountKeys.balances }),
    ])
}

export function useSaveAccount() {
  const invalidate = useInvalidateAccounts()
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: AccountInput }) => {
      const { error } = id
        ? await supabase.from('accounts').update(input).eq('id', id)
        : await supabase.from('accounts').insert(input)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useDeleteAccount() {
  const invalidate = useInvalidateAccounts()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('accounts').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}
