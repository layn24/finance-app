import { useEffect, useSyncExternalStore } from 'react'

import type { TxInput } from '@/features/transactions/api'
import { queryClient } from '@/lib/queryClient'
import { supabase } from '@/lib/supabase'
import { enqueue, markFailed, refreshQueue, removeQueued } from './queue'

/** True for "no connection" failures (retry later), false for real server rejections. */
export function isNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true
  if (error instanceof TypeError) return true
  const message =
    error && typeof error === 'object' && 'message' in error ? String(error.message) : ''
  return /failed to fetch|networkerror|load failed|network request failed|fetch failed/i.test(
    message,
  )
}

/** Server rejections that won't fix themselves by retrying: the user decides. */
function rejection(error: { code?: string; message?: string }): string | null {
  const code = error.code ?? ''
  if (code === '23503') return 'La cuenta o la categoría ya no existe.'
  if (code.startsWith('23') || code.startsWith('22')) return 'El servidor rechazó los datos.'
  return null // auth/expired session/5xx: keep it and retry later
}

async function currentUserId(): Promise<string | null> {
  // getSession reads the local session: works offline.
  const { data } = await supabase.auth.getSession()
  return data.session?.user.id ?? null
}

/** Stores a new movement on the device; it is sent when the connection comes back. */
export async function queueTransaction(id: string, input: TxInput): Promise<void> {
  const userId = await currentUserId()
  if (!userId) throw new Error('no session')
  await enqueue({ id, userId, input, queuedAt: new Date().toISOString() })
}

let running: Promise<number> | null = null

/** Sends queued movements in order. Single-flight; returns how many were sent. */
export function flushQueue(): Promise<number> {
  running ??= doFlush().finally(() => {
    running = null
  })
  return running
}

async function doFlush(): Promise<number> {
  const items = await refreshQueue()
  if (items.length === 0 || !navigator.onLine) return 0
  const userId = await currentUserId()
  if (!userId) return 0
  let sent = 0
  for (const item of items) {
    if (item.userId !== userId || item.error) continue
    const { error } = await supabase.from('transactions').insert({ ...item.input, id: item.id })
    // 23505: it already arrived (e.g. the response was lost) — never a duplicate.
    if (!error || error.code === '23505') {
      await removeQueued(item.id)
      sent++
      continue
    }
    if (isNetworkError(error)) break
    const reason = rejection(error)
    if (reason) await markFailed(item.id, reason)
    else break
  }
  if (sent > 0) await queryClient.invalidateQueries()
  return sent
}

// --- Connection state ---
const subscribeOnline = (l: () => void) => {
  window.addEventListener('online', l)
  window.addEventListener('offline', l)
  return () => {
    window.removeEventListener('online', l)
    window.removeEventListener('offline', l)
  }
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  )
}

/** Mounted inside the unlocked app: sends the queue on start, on reconnect and on return. */
export function useOfflineSync(): void {
  useEffect(() => {
    const flush = () => void flushQueue().catch(() => {})
    const onVisible = () => {
      if (document.visibilityState === 'visible') flush()
    }
    flush()
    window.addEventListener('online', flush)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', flush)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
}
