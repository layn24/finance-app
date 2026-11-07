import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { parseMoneyInput } from '@/lib/money'
import { supabase } from '@/lib/supabase'
import type { Database, Enums, Tables, TablesInsert } from '@/types/database'
import { dueDate, frenchInstallment } from './amortization'

export type LoanBalance = Tables<'v_loan_balance'>
export type LoanPayment = Tables<'loan_payments'> & { transactions: { id: string }[] }
export type LoanDirection = Enums<'loan_direction'>
export type LoanInput = Pick<
  TablesInsert<'loans'>,
  | 'direction'
  | 'counterparty'
  | 'principal_minor'
  | 'currency'
  | 'annual_rate_bps'
  | 'term_months'
  | 'start_date'
  | 'payment_day'
  | 'installment_minor'
  | 'due_date'
  | 'status'
  | 'note'
>
export type PaymentArgs = Database['public']['Functions']['record_loan_payment']['Args']

export const loanKeys = {
  all: ['loans'] as const,
  list: ['loans', 'list'] as const,
  payments: (loanId: string) => ['loans', 'payments', loanId] as const,
}

export function useLoans() {
  return useQuery({
    queryKey: loanKeys.list,
    queryFn: async () => {
      const { data, error } = await supabase.from('v_loan_balance').select('*').order('created_at')
      if (error) throw error
      return data
    },
  })
}

export function useLoanPayments(loanId: string | undefined) {
  return useQuery({
    queryKey: loanKeys.payments(loanId ?? ''),
    enabled: Boolean(loanId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('loan_payments')
        .select('*, transactions(id)')
        .eq('loan_id', loanId ?? '')
        .order('paid_at', { ascending: false })
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as LoanPayment[]
    },
  })
}

function useInvalidateLoans() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: loanKeys.all }),
      // Linked movements change balances, budgets and monthly totals.
      qc.invalidateQueries({ queryKey: ['transactions'] }),
      qc.invalidateQueries({ queryKey: ['account-balances'] }),
      qc.invalidateQueries({ queryKey: ['monthly-summary'] }),
      qc.invalidateQueries({ queryKey: ['budgets'] }),
    ])
}

export function useSaveLoan() {
  const invalidate = useInvalidateLoans()
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: LoanInput }) => {
      if (id) {
        const { error } = await supabase.from('loans').update(input).eq('id', id)
        if (error) throw error
        return id
      }
      const { data, error } = await supabase.from('loans').insert(input).select('id').single()
      if (error) throw error
      return data.id
    },
    onSuccess: invalidate,
  })
}

export function useDeleteLoan() {
  const invalidate = useInvalidateLoans()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('loans').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useRecordPayment() {
  const invalidate = useInvalidateLoans()
  return useMutation({
    mutationFn: async (args: PaymentArgs) => {
      const { data, error } = await supabase.rpc('record_loan_payment', args)
      if (error) throw error
      return data
    },
    onSuccess: invalidate,
  })
}

export type UpdatePaymentArgs = Database['public']['Functions']['update_loan_payment']['Args']

/** Edits a payment and, if linked, its movement (same transaction). */
export function useUpdatePayment() {
  const invalidate = useInvalidateLoans()
  return useMutation({
    mutationFn: async (args: UpdatePaymentArgs) => {
      const { error } = await supabase.rpc('update_loan_payment', args)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useDeletePayment() {
  const invalidate = useInvalidateLoans()
  return useMutation({
    mutationFn: async (paymentId: string) => {
      const { error } = await supabase.rpc('delete_loan_payment', { p_payment_id: paymentId })
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

// ---------------------------------------------------------------------------
// Derived state

/** URL param for the Debo / Me deben tabs. */
export const directionParam = (d: LoanDirection) => (d === 'lent' ? 'me-deben' : 'debo')

/** "12,5" → 1250 basis points (percent with up to 2 decimals, no floats). Empty = 0. */
export const parseRate = (s: string): number | null =>
  s.trim() === '' ? 0 : parseMoneyInput(s.replace('%', ''), 'CRC')
// ---------------------------------------------------------------------------

export type LoanState = 'active' | 'paid' | 'cancelled'

export function loanState(l: Pick<LoanBalance, 'status' | 'outstanding_minor'>): LoanState {
  if (l.status === 'cancelled') return 'cancelled'
  if (l.status === 'paid' || (l.outstanding_minor ?? 0) <= 0) return 'paid'
  return 'active'
}

export const LOAN_STATE_LABEL: Record<LoanState, string> = {
  active: 'Activo',
  paid: 'Pagado',
  cancelled: 'Cancelado',
}

/** The installment the bank charges, or the computed French one when rate + term are known. */
export function effectiveInstallment(
  l: Pick<LoanBalance, 'installment_minor' | 'principal_minor' | 'annual_rate_bps' | 'term_months'>,
): number | null {
  if (l.installment_minor) return l.installment_minor
  if (l.term_months && l.principal_minor > 0) {
    return frenchInstallment(l.principal_minor, l.annual_rate_bps, l.term_months)
  }
  return null
}

/**
 * Next due date: the installment after the payments already made when the loan has a term or
 * a payment day; otherwise the single expected return date (if any).
 */
export function nextDueDate(
  l: Pick<
    LoanBalance,
    'start_date' | 'payment_day' | 'payments_count' | 'term_months' | 'due_date'
  >,
): { date: string; kind: 'installment' | 'due' } | null {
  if (l.term_months || l.payment_day) {
    return {
      date: dueDate(l.start_date, (l.payments_count ?? 0) + 1, l.payment_day),
      kind: 'installment',
    }
  }
  return l.due_date ? { date: l.due_date, kind: 'due' } : null
}

/** Text for the next date, e.g. "Te lo devuelven el" / "Vencido desde el" / "Próxima cuota:". */
export function nextDueLabel(
  next: { kind: 'installment' | 'due' },
  direction: LoanDirection,
  overdue: boolean,
): string {
  if (next.kind === 'installment') return overdue ? 'Cuota atrasada desde el ' : 'Próxima cuota: '
  if (overdue) return 'Vencido desde el '
  return direction === 'lent' ? 'Te lo devuelven el ' : 'Fecha límite: '
}
