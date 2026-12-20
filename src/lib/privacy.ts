import { useSyncExternalStore } from 'react'

/**
 * "Modo privado" (docs/SEGURIDAD.md §3): amounts show as "₡ ••••" until revealed with a tap.
 * The preference lives on this device (like the theme). A reveal is only in memory: it ends
 * after REVEAL_MS, when the app goes to the background, or when the app locks / signs out.
 *
 * The money formatters read `amountsHidden()`, so every amount (lists, billete, charts,
 * aria-labels) is masked from one place; exports use raw decimals and are never masked.
 */
const STORAGE_KEY = 'privacy.hideAmounts'
export const REVEAL_MS = 30_000

let hidePref = readPref()
let revealed = false
let revealTimer: number | undefined
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function readPref(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

/** True when amounts must be masked right now. */
export function amountsHidden(): boolean {
  return hidePref && !revealed
}

export function getHideAmounts(): boolean {
  return hidePref
}

export function setHideAmounts(hide: boolean): void {
  hidePref = hide
  if (hide) localStorage.setItem(STORAGE_KEY, '1')
  else localStorage.removeItem(STORAGE_KEY)
  concealAmounts()
  emit()
}

/** Shows amounts for REVEAL_MS (only meaningful while the preference is on). */
export function revealAmounts(): void {
  if (!hidePref) return
  revealed = true
  window.clearTimeout(revealTimer)
  revealTimer = window.setTimeout(concealAmounts, REVEAL_MS)
  emit()
}

/** Ends a reveal now (background, lock, sign-out, or the user's tap). */
export function concealAmounts(): void {
  window.clearTimeout(revealTimer)
  if (!revealed) return
  revealed = false
  emit()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Re-renders the caller when amounts are hidden or revealed. */
export function usePrivacy(): { hidePref: boolean; hidden: boolean } {
  const pref = useSyncExternalStore(subscribe, getHideAmounts)
  const hidden = useSyncExternalStore(subscribe, amountsHidden)
  return { hidePref: pref, hidden }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') concealAmounts()
  })
}

/** Tests only: back to the defaults. */
export function resetPrivacyForTests(): void {
  window.clearTimeout(revealTimer)
  hidePref = false
  revealed = false
  emit()
}
