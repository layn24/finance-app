import { useLayoutEffect, useState } from 'react'

import { peekLastSeen, takeLastSeen } from '@/features/budgets/lastSeen'

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Exponential ease-out: fast start, gentle landing. */
const easeOut = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t))

/** First paint: the value seen last time (so nothing flashes), unless motion is reduced. */
const initial = (key: string | null, value: number) =>
  key && !reducedMotion() ? (peekLastSeen(key, value) ?? value) : value

/**
 * Counts a number from what Inicio showed last time (lastSeen, in memory) to `value`, once,
 * when it changed. Integer steps only (amounts stay in minor units). Without a previous value,
 * or with reduced motion, it lands on `value` straight away.
 */
export function useCountFrom(key: string, value: number, duration = 900): number {
  const [shown, setShown] = useState(() => initial(key, value))
  useLayoutEffect(() => {
    const from = takeLastSeen(key, value)
    const start = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      if (from === undefined || reducedMotion()) return setShown(value)
      const t = easeOut((now - start) / duration)
      setShown(Math.round(from + (value - from) * t))
      if (t < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [key, value, duration])
  return shown
}

/**
 * For bars: the width seen last time (or 0 on first sight, so the bar fills), then `value` a
 * frame later; pair it with a CSS width transition. With reduced motion it lands on `value`.
 */
export function useGrowFrom(key: string | null, value: number): number {
  const [shown, setShown] = useState(() =>
    reducedMotion() ? value : ((key ? peekLastSeen(key, value) : undefined) ?? 0),
  )
  useLayoutEffect(() => {
    if (key) takeLastSeen(key, value)
    // Two frames: the old width is painted first, then the transition runs to the new one.
    let inner = 0
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setShown(value))
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [key, value])
  return shown
}
