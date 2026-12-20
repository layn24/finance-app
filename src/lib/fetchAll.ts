/** PostgREST returns at most this many rows per request (max_rows in supabase/config.toml). */
export const PAGE_SIZE = 1000

interface Page<T> {
  data: T[] | null
  error: unknown
}

/**
 * Reads every row of a query, page by page. `page` must apply a stable order and
 * `.range(from, to)`. It advances by the rows actually received and stops on an empty page,
 * so a smaller server limit can never cut the result short silently.
 */
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<Page<T>>,
): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE_SIZE - 1)
    if (error) throw error
    if (!data || data.length === 0) return rows
    for (const row of data) rows.push(row)
  }
}
