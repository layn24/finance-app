import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getActivePasskey, getDevicePasskey, registerPasskey, unlockWithPasskey } from './passkey'

type Factor = { id: string; factor_type: string; status: string }
const state = vi.hoisted(() => ({ factors: [] as Factor[] }))

const mfa = vi.hoisted(() => ({
  listFactors: vi.fn(),
  unenroll: vi.fn(),
  webauthn: { register: vi.fn(), authenticate: vi.fn() },
}))

vi.mock('@/lib/supabase', () => ({ supabase: { auth: { mfa } } }))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  state.factors = [{ id: 'totp-1', factor_type: 'totp', status: 'verified' }]
  mfa.listFactors.mockImplementation(async () => ({
    data: { all: state.factors },
    error: null,
  }))
  mfa.unenroll.mockImplementation(async ({ factorId }: { factorId: string }) => {
    state.factors = state.factors.filter((f) => f.id !== factorId)
    return { data: { id: factorId }, error: null }
  })
})

describe('registerPasskey', () => {
  it('asks for this device’s own authenticator with required verification and remembers the factor', async () => {
    mfa.webauthn.register.mockImplementation(async () => {
      state.factors = [
        ...state.factors,
        { id: 'pk-1', factor_type: 'webauthn', status: 'verified' },
      ]
      return { data: {}, error: null }
    })

    expect(await registerPasskey()).toEqual({ ok: true })
    expect(getDevicePasskey()).toBe('pk-1')
    const options = mfa.webauthn.register.mock.calls[0]?.[1]
    expect(options.authenticatorSelection).toMatchObject({
      authenticatorAttachment: 'platform',
      userVerification: 'required',
    })
  })

  it('replaces this device’s previous passkey and cleans abandoned ones', async () => {
    localStorage.setItem('passkey.factorId', 'pk-old')
    state.factors.push(
      { id: 'pk-old', factor_type: 'webauthn', status: 'verified' },
      { id: 'pk-half', factor_type: 'webauthn', status: 'unverified' },
    )
    mfa.webauthn.register.mockImplementation(async () => {
      state.factors = [
        ...state.factors,
        { id: 'pk-2', factor_type: 'webauthn', status: 'verified' },
      ]
      return { data: {}, error: null }
    })

    await registerPasskey()
    expect(getDevicePasskey()).toBe('pk-2')
    expect(state.factors.map((f) => f.id)).toEqual(['totp-1', 'pk-2'])
  })

  it('a cancelled fingerprint is reported as such and stores nothing', async () => {
    mfa.webauthn.register.mockResolvedValue({
      data: null,
      error: { code: 'ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY', cause: { name: 'NotAllowedError' } },
    })
    const result = await registerPasskey()
    expect(result).toMatchObject({ ok: false, cancelled: true })
    expect(getDevicePasskey()).toBeNull()
  })
})

describe('getActivePasskey / unlockWithPasskey', () => {
  it('forgets a passkey removed from the account', async () => {
    localStorage.setItem('passkey.factorId', 'pk-gone')
    expect(await getActivePasskey()).toBeNull()
    expect(getDevicePasskey()).toBeNull()
  })

  it('keeps a verified one', async () => {
    localStorage.setItem('passkey.factorId', 'pk-1')
    state.factors.push({ id: 'pk-1', factor_type: 'webauthn', status: 'verified' })
    expect(await getActivePasskey()).toBe('pk-1')
  })

  it('unlock requires verification and reports server rejections', async () => {
    mfa.webauthn.authenticate.mockResolvedValueOnce({ data: {}, error: null })
    expect(await unlockWithPasskey('pk-1')).toEqual({ ok: true })
    expect(mfa.webauthn.authenticate.mock.calls[0]?.[1]).toMatchObject({
      userVerification: 'required',
    })

    mfa.webauthn.authenticate.mockResolvedValueOnce({
      data: null,
      error: { status: 422, message: 'bad signature' },
    })
    expect(await unlockWithPasskey('pk-1')).toMatchObject({ ok: false, cancelled: false })
  })
})
