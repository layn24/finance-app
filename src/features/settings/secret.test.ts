import { newIngestSecret } from './secret'

describe('newIngestSecret', () => {
  it('is 32 random bytes in hex (64 chars) and different every time', () => {
    const a = newIngestSecret()
    const b = newIngestSecret()
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(b).toMatch(/^[0-9a-f]{64}$/)
    expect(a).not.toBe(b)
  })
})
