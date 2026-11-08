import { describe, expect, it } from 'vitest'

import { routeDirection } from './routeDirection'

describe('routeDirection', () => {
  it('slides between bottom tabs in their order', () => {
    expect(routeDirection('/', '/movimientos')).toBe('from-right')
    expect(routeDirection('/presupuesto', '/movimientos')).toBe('from-left')
    expect(routeDirection('/mas', '/')).toBe('from-left')
  })

  it('pushes into sub-pages and pops back out', () => {
    expect(routeDirection('/movimientos', '/movimientos/abc')).toBe('from-right')
    expect(routeDirection('/movimientos/abc', '/movimientos')).toBe('from-left')
    expect(routeDirection('/mas', '/ahorros')).toBe('from-right')
    expect(routeDirection('/ahorros/abc/editar', '/ahorros')).toBe('from-left')
    expect(routeDirection('/', '/nuevo')).toBe('from-right')
    expect(routeDirection('/nuevo', '/movimientos')).toBe('from-left')
  })

  it('fades between unrelated pages at the same level', () => {
    expect(routeDirection('/ahorros', '/prestamos')).toBe('fade')
    expect(routeDirection('/ajustes/cuentas', '/ajustes/categorias')).toBe('fade')
  })

  it('ignores query-only changes', () => {
    expect(routeDirection('/presupuesto', '/presupuesto')).toBe('none')
  })
})
