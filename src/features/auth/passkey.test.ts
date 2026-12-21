import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { clearPasskey, hasPasskey, registerPasskey, unlockWithPasskey } from './passkey'

const create = vi.fn()
const get = vi.fn()

/** Authenticator data with the given flags byte (offset 32). */
const authData = (flags: number) => {
  const a = new Uint8Array(37)
  a[32] = flags
  return a.buffer
}
const UP = 0x01
const UV = 0x04
const RAW_ID = new Uint8Array([1, 2, 3, 250, 251]).buffer

beforeEach(() => {
  localStorage.clear()
  create.mockReset()
  get.mockReset()
  vi.stubGlobal('navigator', { ...navigator, credentials: { create, get } })
})
afterEach(() => vi.unstubAllGlobals())

describe('registerPasskey', () => {
  it('asks for this phone’s own authenticator with required verification', async () => {
    create.mockResolvedValue({ rawId: RAW_ID })
    expect(await registerPasskey()).toEqual({ ok: true })
    expect(hasPasskey()).toBe(true)
    const { publicKey } = create.mock.lastCall?.[0] ?? {}
    expect(publicKey.authenticatorSelection).toMatchObject({
      authenticatorAttachment: 'platform',
      userVerification: 'required',
    })
    expect(publicKey.rp.id).toBe(location.hostname)
  })

  it('a cancelled fingerprint is reported as such and stores nothing', async () => {
    create.mockRejectedValue(new DOMException('cancel', 'NotAllowedError'))
    expect(await registerPasskey()).toMatchObject({ ok: false, cancelled: true })
    expect(hasPasskey()).toBe(false)
  })
})

describe('unlockWithPasskey', () => {
  beforeEach(async () => {
    create.mockResolvedValue({ rawId: RAW_ID })
    await registerPasskey()
  })

  it('unlocks when the phone verified the user, with only this credential allowed', async () => {
    get.mockResolvedValue({ rawId: RAW_ID, response: { authenticatorData: authData(UP | UV) } })
    expect(await unlockWithPasskey()).toEqual({ ok: true })
    const { publicKey } = get.mock.lastCall?.[0] ?? {}
    expect(publicKey.userVerification).toBe('required')
    expect([...new Uint8Array(publicKey.allowCredentials[0].id)]).toEqual([1, 2, 3, 250, 251])
  })

  it('presence without verification does not unlock', async () => {
    get.mockResolvedValue({ rawId: RAW_ID, response: { authenticatorData: authData(UP) } })
    expect(await unlockWithPasskey()).toMatchObject({ ok: false, cancelled: false })
  })

  it('another credential does not unlock', async () => {
    get.mockResolvedValue({
      rawId: new Uint8Array([9]).buffer,
      response: { authenticatorData: authData(UP | UV) },
    })
    expect(await unlockWithPasskey()).toMatchObject({ ok: false })
  })

  it('without a registered passkey nothing is asked', async () => {
    clearPasskey()
    expect(await unlockWithPasskey()).toMatchObject({ ok: false })
    expect(get).not.toHaveBeenCalled()
  })
})
