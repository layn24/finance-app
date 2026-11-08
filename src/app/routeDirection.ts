/** Where the new screen enters from, so navigation has a sense of place. */
export type RouteDirection = 'from-right' | 'from-left' | 'fade' | 'none'

/** Bottom tabs, left to right (the (+) sits between Movimientos and Presupuesto). */
const TABS = ['/', '/movimientos', '/presupuesto', '/mas']

/**
 * Depth of a screen: tabs are 0; a tab's sub-page is 1 (/movimientos/:id); screens reached
 * from "Más" or the side nav count one per segment (/ahorros = 1, /ahorros/:id/editar = 3).
 */
function level(path: string): number {
  if (TABS.includes(path)) return 0
  const segments = path.split('/').filter(Boolean)
  return TABS.includes(`/${segments[0] ?? ''}`) ? segments.length - 1 : segments.length
}

export function routeDirection(prev: string, next: string): RouteDirection {
  if (prev === next) return 'none'
  const a = TABS.indexOf(prev)
  const b = TABS.indexOf(next)
  if (a !== -1 && b !== -1) return b > a ? 'from-right' : 'from-left'
  const la = level(prev)
  const lb = level(next)
  if (lb > la) return 'from-right'
  if (lb < la) return 'from-left'
  return 'fade'
}
