import type { AuthenticatorAssuranceLevels } from '@supabase/supabase-js'

export type AuthStatus = 'loading' | 'signedOut' | 'needsEnroll' | 'needsVerify' | 'ready'

interface Assurance {
  currentLevel: AuthenticatorAssuranceLevels | null
  nextLevel: AuthenticatorAssuranceLevels | null
}

/**
 * MFA is mandatory: a session is only usable at aal2. With aal1 the user must verify an
 * existing TOTP factor, or enroll one if none is verified yet.
 */
export function resolveAuthStatus(hasSession: boolean, aal: Assurance | null): AuthStatus {
  if (!hasSession || !aal) return 'signedOut'
  if (aal.currentLevel === 'aal2') return 'ready'
  if (aal.nextLevel === 'aal2') return 'needsVerify'
  return 'needsEnroll'
}

export const pathForStatus: Record<Exclude<AuthStatus, 'loading'>, string> = {
  signedOut: '/login',
  needsEnroll: '/mfa/enrolar',
  needsVerify: '/mfa/verificar',
  ready: '/',
}
