import { describe, expect, it } from 'vitest'

import { FILETE_DOTS, FILETE_PATH, FILETE_WIDTH } from './filete'

describe('filete', () => {
  it('is one closed outline that spans the whole repeat and stays inside the tile', () => {
    expect(FILETE_PATH.startsWith('M0 ')).toBe(true)
    expect(FILETE_PATH.endsWith('Z')).toBe(true)
    const ys = [...FILETE_PATH.matchAll(/[ML]([\d.]+) ([\d.-]+)/g)].map((m) => Number(m[2]))
    const xs = [...FILETE_PATH.matchAll(/[ML]([\d.]+) /g)].map((m) => Number(m[1]))
    expect(Math.max(...xs)).toBe(FILETE_WIDTH)
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...ys)).toBeLessThanOrEqual(12)
  })

  it('has uneven beats (hand-painted, not a regular sine)', () => {
    expect(FILETE_WIDTH).toBe(178)
    expect(new Set(FILETE_DOTS.map((d) => d.cy)).size).toBeGreaterThan(1)
  })
})
