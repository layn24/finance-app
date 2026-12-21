import type { QueryClient } from '@tanstack/react-query'

/**
 * Every cached query that reads movements (directly or through a view). A change to a
 * movement (amount, category, status…) must refresh all of them, or a list keeps showing
 * the old row until the 30 s staleTime runs out or the app restarts.
 */
export const MOVEMENT_QUERY_KEYS = [
  ['transactions'], // Movimientos list, detail and Inicio's "Últimos movimientos"
  ['review'], // Por revisar (pending imports) and its count on Inicio and the menu
  ['account-balances'],
  ['monthly-summary'],
  ['budgets'],
  ['summary'], // Resumen: categories, daily and trend
  ['category-usage'], // category order in the form
] as const

export function invalidateMovements(qc: QueryClient) {
  return Promise.all(MOVEMENT_QUERY_KEYS.map((queryKey) => qc.invalidateQueries({ queryKey })))
}
