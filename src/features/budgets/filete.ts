/**
 * The Sarchí filete as one brush stroke: a wave whose beats differ in length and height, and
 * whose width swells on the up-stroke and thins to a hairline on the down-stroke, like a
 * loaded brush. Built once as a filled outline (no stroke), tiled by <pattern>.
 */

/** [length, height] of each beat in the repeat; uneven on purpose (painted by hand). */
const BEATS: readonly (readonly [number, number])[] = [
  [38, 3.2],
  [47, 4.3],
  [41, 2.7],
  [52, 4.0],
]

const MID = 6 // vertical center of the 12-unit-tall tile
const THIN = 0.55
const THICK = 3.4
const STEPS = 14 // samples per beat: smooth at any phone size

export const FILETE_WIDTH = BEATS.reduce((sum, [w]) => sum + w, 0)

interface Pt {
  x: number
  top: number
  bottom: number
}

function samples(): Pt[] {
  const pts: Pt[] = []
  let x0 = 0
  BEATS.forEach(([w, a], b) => {
    for (let i = b === 0 ? 0 : 1; i <= STEPS; i++) {
      const u = i / STEPS
      const y = MID - a * Math.sin(2 * Math.PI * u)
      // Swells while the brush climbs (first half), thins as it falls.
      const swell = Math.max(0, Math.sin(Math.PI * Math.min(1, u * 1.6)))
      const th = THIN + (THICK - THIN) * swell ** 1.4
      pts.push({ x: x0 + w * u, top: y - th / 2, bottom: y + th / 2 })
    }
    x0 += w
  })
  return pts
}

const r = (n: number) => Math.round(n * 100) / 100

/** Filled outline: along the top edge, back along the bottom edge. */
export const FILETE_PATH = (() => {
  const pts = samples()
  const top = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${r(p.x)} ${r(p.top)}`).join(' ')
  const bottom = [...pts]
    .reverse()
    .map((p) => `L${r(p.x)} ${r(p.bottom)}`)
    .join(' ')
  return `${top} ${bottom} Z`
})()

/** One painted dot in the trough of every other beat, at that beat's own height. */
export const FILETE_DOTS: { cx: number; cy: number; r: number }[] = (() => {
  const dots: { cx: number; cy: number; r: number }[] = []
  let x0 = 0
  BEATS.forEach(([w, a], b) => {
    if (b % 2 === 0) dots.push({ cx: r(x0 + w * 0.75), cy: r(MID - a - 0.4), r: 1.15 })
    x0 += w
  })
  return dots
})()
