/**
 * The last numbers Inicio showed (what's left, a strip's %), kept ONLY in memory so that the
 * billete can count from the old value to the new one after you register a movement.
 * Never written to disk (SEGURIDAD §3); cleared on lock and sign-out with the query cache.
 */
const seen = new Map<string, number>()

export function rememberSeen(key: string, value: number): void {
  seen.set(key, value)
}

/** Read-only: the value shown last time if it differs from `current` (safe during render). */
export function peekLastSeen(key: string, current: number): number | undefined {
  const before = seen.get(key)
  return before !== undefined && before !== current ? before : undefined
}

/**
 * The value shown last time, if it differs from `current` (then `current` becomes the new
 * last-seen value). Undefined on first sight or when nothing changed.
 */
export function takeLastSeen(key: string, current: number): number | undefined {
  const before = seen.get(key)
  seen.set(key, current)
  return before !== undefined && before !== current ? before : undefined
}

export function clearLastSeen(): void {
  seen.clear()
}
