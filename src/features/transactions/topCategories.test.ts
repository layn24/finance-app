import { describe, expect, it } from 'vitest'

import { pickTopCategories } from './topCategories'

const cats = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => ({ id }))

describe('pickTopCategories', () => {
  it('shows the most used first, then fills with the usual order', () => {
    const usage = new Map([
      ['g', 9],
      ['c', 4],
      ['h', 4],
    ])
    expect(pickTopCategories(cats, usage, 5).map((c) => c.id)).toEqual(['g', 'c', 'h', 'a', 'b'])
  })

  it('keeps the usual order when there is no history yet', () => {
    expect(pickTopCategories(cats, new Map(), 5).map((c) => c.id)).toEqual([
      'a',
      'b',
      'c',
      'd',
      'e',
    ])
  })

  it('always includes the selected category (editing, rule suggestion)', () => {
    const usage = new Map([['a', 3]])
    const top = pickTopCategories(cats, usage, 3, 'h').map((c) => c.id)
    expect(top).toEqual(['a', 'b', 'h'])
  })

  it('returns everything when there are few categories', () => {
    expect(pickTopCategories(cats.slice(0, 4), new Map(), 5)).toHaveLength(4)
  })
})
