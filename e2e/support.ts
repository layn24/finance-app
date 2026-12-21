import { execSync } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * E2E runs ONLY against the local Supabase stack (`supabase start`): fake users, fake data.
 * The local keys come from `supabase status` (they are the CLI's public demo keys).
 */
export interface LocalEnv {
  API_URL: string
  ANON_KEY: string
  SERVICE_ROLE_KEY: string
}

export function localEnv(): LocalEnv {
  const raw = execSync('supabase status -o env', {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  const env = Object.fromEntries(
    raw
      .split(/\r?\n/)
      .filter((l) => l.includes('='))
      .map((l) => {
        const i = l.indexOf('=')
        return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, '')]
      }),
  ) as Partial<LocalEnv>
  const { API_URL, ANON_KEY, SERVICE_ROLE_KEY } = env
  if (!API_URL || !ANON_KEY || !SERVICE_ROLE_KEY) throw new Error('Run `supabase start` first')
  if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(API_URL)) {
    throw new Error(`E2E must target the local stack, got ${API_URL}`)
  }
  return { API_URL, ANON_KEY, SERVICE_ROLE_KEY }
}

/** RFC 6238 TOTP (SHA-1, 6 digits, 30 s) — same as authenticator apps. */
export function totp(secret: string, at = Date.now()): string {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const c of secret.replace(/[\s=]/g, '').toUpperCase())
    bits += A.indexOf(c).toString(2).padStart(5, '0')
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)))
  const h = createHmac('sha1', key).update(counter).digest()
  const o = (h[h.length - 1] ?? 0) & 15
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

/** A code from a 30 s window not used yet in this run (some servers reject reused codes). */
const usedWindows = new Map<string, number>()
export async function freshTotp(secret: string): Promise<string> {
  for (;;) {
    const win = Math.floor(Date.now() / 30_000)
    if (usedWindows.get(secret) !== win) {
      usedWindows.set(secret, win)
      return totp(secret)
    }
    await new Promise((r) => setTimeout(r, 1_000))
  }
}

export interface TestUser {
  email: string
  password: string
  secret: string
  /** 30 s window already used during setup. */
  usedWindow: number
}

export const STATE_FILE = resolve(import.meta.dirname, '.auth', 'users.json')
export const STORAGE_FILE = resolve(import.meta.dirname, '.auth', 'storage.json')

type Users = { main: TestUser; logout: TestUser; wipe: TestUser; passkey: TestUser }

export function users(): Users {
  if (!existsSync(STATE_FILE)) throw new Error('global setup did not run')
  const u = JSON.parse(readFileSync(STATE_FILE, 'utf8')) as Users
  usedWindows.set(u.main.secret, u.main.usedWindow)
  usedWindows.set(u.logout.secret, u.logout.usedWindow)
  usedWindows.set(u.wipe.secret, u.wipe.usedWindow)
  usedWindows.set(u.passkey.secret, u.passkey.usedWindow)
  return u
}
