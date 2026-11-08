import { useSyncExternalStore } from 'react'
import { registerSW } from 'virtual:pwa-register'

const UPDATE_INTERVAL_MS = 60 * 60 * 1000

/**
 * Service worker registration lives OUTSIDE the React app (started from main.tsx before the
 * app is imported). If a deploy ships a build that crashes while loading, the next fixed
 * version can still be detected and applied from the boot error screen.
 */
let needRefresh = false
let update: ((reload?: boolean) => Promise<void>) | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function startUpdates(): void {
  if (update || !('serviceWorker' in navigator)) return
  update = registerSW({
    onNeedRefresh() {
      needRefresh = true
      emit()
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return
      // An installed PWA can stay alive in the background for days: besides the check on
      // load, look for updates whenever the app becomes visible again and once an hour.
      const check = () => {
        if (navigator.onLine) void registration.update().catch(() => {})
      }
      setInterval(check, UPDATE_INTERVAL_MS)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
    },
  })
}

export function subscribeUpdates(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const hasUpdate = () => needRefresh

/** Activates the waiting service worker and reloads (falls back to a plain reload). */
export function applyUpdate(): void {
  if (update) void update(true)
  else location.reload()
}

export function dismissUpdate(): void {
  needRefresh = false
  emit()
}

export function useNeedRefresh(): boolean {
  return useSyncExternalStore(subscribeUpdates, hasUpdate, () => false)
}
