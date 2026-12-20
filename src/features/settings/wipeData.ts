import { getTotpFactorId, verifyTotp } from '@/features/auth/mfa'
import { clearLastSeen } from '@/features/budgets/lastSeen'
import { clearQueue } from '@/features/offline/queue'
import { clearTxPrefs } from '@/features/transactions/prefs'
import { queryClient } from '@/lib/queryClient'
import { supabase } from '@/lib/supabase'

/**
 * "Eliminar todos mis datos" (docs/SEGURIDAD.md §8). The fresh TOTP verification puts a new
 * `totp` timestamp in the JWT, which `delete_all_my_data()` checks (≤ 5 min) before deleting.
 * Keeps the user and their MFA. Returns an error message, or null when everything was deleted.
 */
export async function deleteAllMyData(code: string): Promise<string | null> {
  let factorId: string
  try {
    factorId = await getTotpFactorId()
  } catch {
    return 'No se pudo verificar. Revisa tu conexión.'
  }
  const verified = await verifyTotp(factorId, code)
  if (!verified.ok) return verified.message

  const { error } = await supabase.rpc('delete_all_my_data')
  if (error) return 'No se pudo eliminar. Tus datos siguen intactos; inténtalo de nuevo.'

  // Nothing deleted may come back from this device: queued movements, cached data, prefs.
  await clearQueue()
  clearLastSeen()
  clearTxPrefs()
  await queryClient.resetQueries()
  return null
}
