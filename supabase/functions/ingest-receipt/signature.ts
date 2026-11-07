/**
 * Request authentication: HMAC-SHA256(secret, `${timestamp}.${rawBody}`) in hex, compared in
 * constant time, inside a ±300 s window (anti-replay). docs/SEGURIDAD.md §4.
 */

export const MAX_SKEW_SECONDS = 300

const encoder = new TextEncoder()

export async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message)))
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Compares two strings without short-circuiting on the first different character. */
export function timingSafeEqual(a: string, b: string): boolean {
  const x = encoder.encode(a)
  const y = encoder.encode(b)
  let diff = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diff === 0
}

export type AuthFailure = 'missing' | 'stale' | 'bad-signature'

/** null when the request is authentic; otherwise why it is not. */
export async function verifyRequest(
  secret: string,
  timestampHeader: string | null,
  signatureHeader: string | null,
  rawBody: string,
  nowSeconds: number,
): Promise<AuthFailure | null> {
  if (!timestampHeader || !signatureHeader) return 'missing'
  if (!/^\d{9,11}$/.test(timestampHeader) || !/^[0-9a-f]{64}$/i.test(signatureHeader)) {
    return 'missing'
  }
  if (Math.abs(nowSeconds - Number(timestampHeader)) > MAX_SKEW_SECONDS) return 'stale'
  const expected = await hmacHex(secret, `${timestampHeader}.${rawBody}`)
  return timingSafeEqual(expected, signatureHeader.toLowerCase()) ? null : 'bad-signature'
}
