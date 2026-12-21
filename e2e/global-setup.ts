import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

import { localEnv, STATE_FILE, totp, type TestUser } from './support'

/** Creates fresh test users with TOTP enrolled, a CRC account and the suggested categories. */
export default async function globalSetup(): Promise<void> {
  const env = localEnv()
  const run = Date.now().toString(36)
  const main = await createUser(env, `e2e-${run}@example.test`)
  const logout = await createUser(env, `e2e-logout-${run}@example.test`)
  const wipe = await createUser(env, `e2e-wipe-${run}@example.test`)
  const passkey = await createUser(env, `e2e-passkey-${run}@example.test`)
  mkdirSync(dirname(STATE_FILE), { recursive: true })
  writeFileSync(STATE_FILE, JSON.stringify({ main, logout, wipe, passkey }))
}

async function call(url: string, init: RequestInit): Promise<Record<string, unknown>> {
  const res = await fetch(url, init)
  const text = await res.text()
  if (!res.ok)
    throw new Error(`${init.method ?? 'GET'} ${url} → ${res.status} ${text.slice(0, 200)}`)
  return text ? (JSON.parse(text) as Record<string, unknown>) : {}
}

async function createUser(env: ReturnType<typeof localEnv>, email: string): Promise<TestUser> {
  const password = `E2e-${Math.random().toString(36).slice(2)}-Aa1`
  const json = { 'Content-Type': 'application/json' }
  const admin = {
    ...json,
    apikey: env.SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SERVICE_ROLE_KEY}`,
  }
  await call(`${env.API_URL}/auth/v1/admin/users`, {
    method: 'POST',
    headers: admin,
    body: JSON.stringify({ email, password, email_confirm: true }),
  })

  const anon = { ...json, apikey: env.ANON_KEY }
  const login = await call(`${env.API_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: anon,
    body: JSON.stringify({ email, password }),
  })
  const aal1 = { ...anon, Authorization: `Bearer ${String(login.access_token)}` }
  const factor = await call(`${env.API_URL}/auth/v1/factors`, {
    method: 'POST',
    headers: aal1,
    body: JSON.stringify({ factor_type: 'totp', friendly_name: 'e2e' }),
  })
  const secret = String((factor.totp as { secret: string }).secret)
  const challenge = await call(`${env.API_URL}/auth/v1/factors/${String(factor.id)}/challenge`, {
    method: 'POST',
    headers: aal1,
  })
  const usedWindow = Math.floor(Date.now() / 30_000)
  const verified = await call(`${env.API_URL}/auth/v1/factors/${String(factor.id)}/verify`, {
    method: 'POST',
    headers: aal1,
    body: JSON.stringify({ challenge_id: challenge.id, code: totp(secret) }),
  })

  // aal2 session: seed the data the tests need (RLS requires aal2).
  const aal2 = { ...anon, Authorization: `Bearer ${String(verified.access_token)}` }
  await call(`${env.API_URL}/rest/v1/rpc/seed_default_categories`, {
    method: 'POST',
    headers: aal2,
    body: '{}',
  })
  await call(`${env.API_URL}/rest/v1/accounts`, {
    method: 'POST',
    headers: aal2,
    body: JSON.stringify({ name: 'Cuenta E2E', kind: 'checking', currency: 'CRC' }),
  })
  return { email, password, secret, usedWindow }
}
