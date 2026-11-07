import type { AuthenticatorAssuranceLevels } from '@supabase/supabase-js'

export interface FakeAuthState {
  session: boolean
  currentLevel: AuthenticatorAssuranceLevels
  nextLevel: AuthenticatorAssuranceLevels
}

export const fakeAuth: FakeAuthState = { session: true, currentLevel: 'aal2', nextLevel: 'aal2' }

/** Rows returned by `from(table)` selects; tests fill this per case. */
export const fakeTables: Record<string, unknown[]> = {}
/** Every write made through `from(table).insert/update/delete`. */
export const writes: { table: string; op: string; payload?: unknown }[] = []

/** Chainable PostgREST-like builder: filters are ignored, awaiting yields the table rows. */
function builder(table: string) {
  let op = 'select'
  let single = false
  let counting = false
  const b: Record<string, unknown> = {}
  b.select = (_cols?: string, opts?: { count?: string }) => {
    counting = Boolean(opts?.count)
    return b
  }
  for (const m of ['eq', 'neq', 'or', 'in', 'order', 'range', 'limit', 'gte', 'gt', 'lte', 'lt']) {
    b[m] = () => b
  }
  b.maybeSingle = () => {
    single = true
    return b
  }
  for (const m of ['insert', 'update', 'upsert', 'delete']) {
    b[m] = (payload?: unknown) => {
      op = m
      writes.push({ table, op: m, payload })
      return b
    }
  }
  b.then = (resolve: (v: unknown) => unknown) => {
    const rows = fakeTables[table] ?? []
    return Promise.resolve(
      resolve(
        op === 'select'
          ? counting
            ? { data: null, count: rows.length, error: null }
            : { data: single ? (rows[0] ?? null) : rows, error: null }
          : { data: null, error: null },
      ),
    )
  }
  return b
}

/** Minimal stand-in for the Supabase client, used with vi.mock('@/lib/supabase'). */
export const supabaseMock = {
  from: vi.fn((table: string) => builder(table)),
  rpc: vi.fn(async () => ({ data: 0, error: null })),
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
