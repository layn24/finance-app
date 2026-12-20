import { useSyncExternalStore } from 'react'

import type { TxInput } from '@/features/transactions/api'

/**
 * Offline queue for NEW movements only (IndexedDB). Each item already carries the final
 * transaction id, so sending it twice can never duplicate it (the second insert hits the
 * primary key). Nothing else is stored locally, and signing out deletes this database.
 */
export interface QueuedTx {
  /** Final transaction id (uuid), generated on the device. */
  id: string
  /** Owner when it was queued: never sent with another user's session. */
  userId: string
  input: TxInput
  queuedAt: string
  /** Set when the server rejected it (not a connection problem): the user decides. */
  error?: string
}

const DB_NAME = 'finanzas-offline'
const STORE = 'tx-queue'

interface Backend {
  all(): Promise<QueuedTx[]>
  put(item: QueuedTx): Promise<void>
  remove(id: string): Promise<void>
}

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error ?? new Error('IndexedDB error'))
  })
}

function idbBackend(): Backend {
  let db: Promise<IDBDatabase> | null = null
  const open = () => {
    db ??= new Promise((resolve, reject) => {
      const r = indexedDB.open(DB_NAME, 1)
      r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' })
      r.onsuccess = () => {
        const conn = r.result
        // signOutAndClear() deletes the database: let it, and reopen next time.
        conn.onversionchange = () => {
          conn.close()
          db = null
        }
        resolve(conn)
      }
      r.onerror = () => {
        db = null
        reject(r.error ?? new Error('IndexedDB error'))
      }
    })
    return db
  }
  const store = async (mode: IDBTransactionMode) =>
    (await open()).transaction(STORE, mode).objectStore(STORE)
  return {
    all: async () => request((await store('readonly')).getAll() as IDBRequest<QueuedTx[]>),
    put: async (item) => void (await request((await store('readwrite')).put(item))),
    remove: async (id) => void (await request((await store('readwrite')).delete(id))),
  }
}

function memoryBackend(): Backend {
  const items = new Map<string, QueuedTx>()
  return {
    all: () => Promise.resolve([...items.values()]),
    put: (item) => Promise.resolve(void items.set(item.id, item)),
    remove: (id) => Promise.resolve(void items.delete(id)),
  }
}

let backend: Backend = typeof indexedDB === 'undefined' ? memoryBackend() : idbBackend()

/** Tests: start from an empty in-memory queue. */
export function resetQueueForTests(): void {
  backend = memoryBackend()
  snapshot = []
  emit()
}

// --- Snapshot for React (sorted oldest first) ---
let snapshot: QueuedTx[] = []
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export async function refreshQueue(): Promise<QueuedTx[]> {
  const items = await backend.all().catch(() => [])
  snapshot = items.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt))
  emit()
  return snapshot
}

export async function enqueue(item: QueuedTx): Promise<void> {
  await backend.put(item)
  await refreshQueue()
}

export async function markFailed(id: string, error: string): Promise<void> {
  const item = snapshot.find((i) => i.id === id)
  if (item) await backend.put({ ...item, error })
  await refreshQueue()
}

export async function removeQueued(id: string): Promise<void> {
  await backend.remove(id)
  await refreshQueue()
}

/** Drops every queued movement (after "Eliminar todos mis datos": nothing may sync back). */
export async function clearQueue(): Promise<void> {
  const items = await backend.all().catch(() => [])
  await Promise.all(items.map((item) => backend.remove(item.id)))
  await refreshQueue()
}

export function useQueuedTransactions(): QueuedTx[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => snapshot,
    () => snapshot,
  )
}

// Load what is waiting from a previous session (e.g. to warn before signing out).
if (typeof window !== 'undefined') void refreshQueue()
