import type { AuthenticatorAssuranceLevels } from '@supabase/supabase-js'

export interface FakeAuthState {
  session: boolean
  currentLevel: AuthenticatorAssuranceLevels
  nextLevel: AuthenticatorAssuranceLevels
}

export const fakeAuth: FakeAuthState = { session: true, currentLevel: 'aal2', nextLevel: 'aal2' }

/** Minimal stand-in for the Supabase client, used with vi.mock('@/lib/supabase'). */
export const supabaseMock = {
  auth: {
    getSession: vi.fn(async () => ({
      data: { session: fakeAuth.session ? { user: { email: 'yo@example.com' } } : null },
      error: null,
    })),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    signInWithPassword: vi.fn(async () => ({ data: {}, error: null as unknown })),
    signOut: vi.fn(async () => ({ error: null as unknown })),
    mfa: {
      getAuthenticatorAssuranceLevel: vi.fn(async () => ({
        data: { currentLevel: fakeAuth.currentLevel, nextLevel: fakeAuth.nextLevel },
        error: null,
      })),
      listFactors: vi.fn(async () => ({
        data: { all: [], totp: [{ id: 'factor-1' }], phone: [] },
        error: null,
      })),
      challengeAndVerify: vi.fn(async () => ({ data: {}, error: null as unknown })),
      enroll: vi.fn(),
      unenroll: vi.fn(),
    },
  },
}

export function setFakeAuth(state: Partial<FakeAuthState>): void {
  Object.assign(fakeAuth, { session: true, currentLevel: 'aal2', nextLevel: 'aal2' }, state)
}
