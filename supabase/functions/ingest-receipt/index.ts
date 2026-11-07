/**
 * ingest-receipt — receives the fields Apps Script extracted from a receipt email.
 * Authenticated by HMAC (verify_jwt = false for this function only); see handler.ts.
 *
 * Secrets: INGEST_HMAC_SECRET, OWNER_USER_ID (`supabase secrets set …`).
 * SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected by the Edge runtime.
 */
import { createHandler } from './handler.ts'
import { supabaseStore } from './store.ts'

function env(name: string): string {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing ${name}`)
  return value
}

const secret = env('INGEST_HMAC_SECRET')
if (secret.length < 32) throw new Error('INGEST_HMAC_SECRET is too short')

const handler = createHandler({
  secret,
  store: supabaseStore(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), env('OWNER_USER_ID')),
})

Deno.serve(handler)
