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
let registration: ServiceWorkerRegistration | undefined
let updating = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function startUpdates(): void {
  if (update || !('serviceWorker' in navigator)) return
  update = registerSW({
    onNeedRefresh() {
      needRefresh = true
      emit()
    },
    onRegisteredSW(_url, reg) {
      registration = reg
      if (!reg) return
      // An installed PWA can stay alive in the background for days: besides the check on
      // load, look for updates whenever the app becomes visible again and once an hour.
      const check = () => {
        if (navigator.onLine) void reg.update().catch(() => {})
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

/**
 * Activates the new version and reloads into it.
 *
 * Bug fixed here ("Actualizar does nothing", reproduced): when the app was opened for the
 * first time and left open (an installed PWA can live in the background for days), the page
 * is never controlled by the service worker. A new deploy then activates on its own — there
 * is no waiting worker — yet the banner shows, and the plugin waits for a `controlling` event
 * that never comes. So: with nothing waiting (or an uncontrolled page), just reload; else ask
 * the waiting worker to take over and reload when it is active, with a timed fallback.
 */
export function applyUpdate(): void {
  if (updating) return
  updating = true
  emit()
  let reloaded = false
  const reload = () => {
    if (reloaded) return
    reloaded = true
    location.reload()
  }
  const waiting = registration?.waiting
  if (!waiting || !navigator.serviceWorker?.controller) {
    reload()
    return
  }
  waiting.addEventListener('statechange', () => {
    if (waiting.state === 'activated') reload()
  })
  navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true })
  waiting.postMessage({ type: 'SKIP_WAITING' })
  if (update) void update(true).catch(() => {})
  window.setTimeout(reload, 4000)
}

export const isUpdating = () => updating

export function dismissUpdate(): void {
  needRefresh = false
  emit()
}

export function useNeedRefresh(): boolean {
  return useSyncExternalStore(subscribeUpdates, hasUpdate, () => false)
}

export function useUpdating(): boolean {
  return useSyncExternalStore(subscribeUpdates, isUpdating, () => false)
}
