import { fetchAll, PAGE_SIZE } from './fetchAll'

const source = Array.from({ length: PAGE_SIZE * 2 + 5 }, (_, i) => i)

describe('fetchAll', () => {
  it('joins every page in order', async () => {
    const rows = await fetchAll(async (from, to) => ({
      data: source.slice(from, to + 1),
      error: null,
    }))
    expect(rows).toEqual(source)
  })

  it('loses nothing when the server returns fewer rows than asked', async () => {
    const rows = await fetchAll(async (from) => ({
      data: source.slice(from, from + 300),
      error: null,
    }))
    expect(rows).toEqual(source)
  })

  it('fails as a whole if any page fails', async () => {
    const error = new Error('network')
    await expect(
      fetchAll(async (from, to) =>
        from === 0 ? { data: source.slice(0, to + 1), error: null } : { data: null, error },
      ),
    ).rejects.toBe(error)
  })
})
