import { clearLastSeen } from '@/features/budgets/lastSeen'
import { clearLockState } from '@/features/lock/lockStorage'
import { clearPasskey } from './passkey'
import { clearTxPrefs } from '@/features/transactions/prefs'
import { concealAmounts } from '@/lib/privacy'
import { queryClient } from '@/lib/queryClient'
import { supabase } from '@/lib/supabase'

/**
 * Signs out everywhere and wipes local data (docs/SEGURIDAD.md §3): query cache, IndexedDB
 * and any Cache Storage except the precached app shell (which holds no user data).
 */
export async function signOutAndClear(): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope: 'global' })
  // Offline or token already revoked: at least drop the local session.
  if (error) await supabase.auth.signOut({ scope: 'local' })
  queryClient.clear()
  clearLastSeen()
  concealAmounts()
  clearLockState()
  clearPasskey()
  clearTxPrefs()
  await clearLocalData()
}

export async function clearLocalData(): Promise<void> {
  if (typeof indexedDB !== 'undefined' && 'databases' in indexedDB) {
    const dbs = await indexedDB.databases()
    for (const { name } of dbs) if (name) indexedDB.deleteDatabase(name)
  }
  if (typeof caches !== 'undefined') {
    const keys = await caches.keys()
    await Promise.all(
      keys.filter((k) => !k.startsWith('workbox-precache')).map((k) => caches.delete(k)),
    )
  }
}
