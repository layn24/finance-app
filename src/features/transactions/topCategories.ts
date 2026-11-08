/**
 * The `n` categories to show first in the form: most used first (ties keep the usual order),
 * then the usual order. The selected one (editing, or suggested by a rule) is always included.
 */
export function pickTopCategories<T extends { id: string }>(
  categories: T[],
  usage: Map<string, number>,
  n: number,
  selectedId?: string,
): T[] {
  if (categories.length <= n) return categories
  const ranked = categories
    .map((c, i) => ({ c, i, uses: usage.get(c.id) ?? 0 }))
    .sort((a, b) => b.uses - a.uses || a.i - b.i)
    .map((x) => x.c)
  const top = ranked.slice(0, n)
  if (selectedId && !top.some((c) => c.id === selectedId)) {
    const selected = categories.find((c) => c.id === selectedId)
    if (selected) top[n - 1] = selected
  }
  return top
}
