import { resolveAuthStatus } from './authStatus'

describe('resolveAuthStatus', () => {
  it('is signed out without a session', () => {
    expect(resolveAuthStatus(false, { currentLevel: 'aal2', nextLevel: 'aal2' })).toBe('signedOut')
    expect(resolveAuthStatus(true, null)).toBe('signedOut')
  })

  it('requires enrolling TOTP when no factor is verified', () => {
    expect(resolveAuthStatus(true, { currentLevel: 'aal1', nextLevel: 'aal1' })).toBe('needsEnroll')
  })

  it('requires verifying TOTP when a factor exists but the session is aal1', () => {
    expect(resolveAuthStatus(true, { currentLevel: 'aal1', nextLevel: 'aal2' })).toBe('needsVerify')
  })

  it('is ready only at aal2', () => {
    expect(resolveAuthStatus(true, { currentLevel: 'aal2', nextLevel: 'aal2' })).toBe('ready')
  })
})
