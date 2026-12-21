/**
 * Fingerprint unlock: a passkey that lives only on this phone, used as a LOCAL unlock
 * (docs/SEGURIDAD.md §3). The inactivity lock is already a local screen over a live aal2
 * session; the fingerprint is another way to lift it, verified by the phone itself
 * (biometrics or screen lock, never mere presence). Supabase is not involved: hosted projects
 * do not support WebAuthn MFA factors yet.
 *
 * Only the credential id is stored (not a secret: the private key never leaves the phone's
 * secure hardware). The TOTP code keeps working, and is still required to sign in and to
 * delete all data. Signing out forgets the passkey.
 */
const KEY_CREDENTIAL = 'passkey.credentialId'
const TIMEOUT_MS = 60_000

export type PasskeyResult = { ok: true } | { ok: false; cancelled: boolean; message: string }

function read(): string | null {
  try {
    return localStorage.getItem(KEY_CREDENTIAL)
  } catch {
    return null
  }
}

function write(id: string | null): void {
  try {
    if (id === null) localStorage.removeItem(KEY_CREDENTIAL)
    else localStorage.setItem(KEY_CREDENTIAL, id)
  } catch {
    // Storage blocked: the fingerprint simply is not offered on this device.
  }
}

const toBase64Url = (buf: ArrayBuffer): string =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

const fromBase64Url = (s: string): Uint8Array<ArrayBuffer> => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

const random = (n: number) => crypto.getRandomValues(new Uint8Array(n))

/** Authenticator data flags: bit 2 = the user was verified (fingerprint / screen lock). */
const userVerified = (authData: ArrayBuffer): boolean =>
  ((new Uint8Array(authData)[32] ?? 0) & 0x04) !== 0

/** This device has a fingerprint unlock set up. */
export const hasPasskey = (): boolean => read() !== null

/** Forgets this device's fingerprint unlock (on sign-out and "Quitar huella"). */
export const clearPasskey = (): void => write(null)

/** WebAuthn with a built-in authenticator (fingerprint, face or screen lock). */
export async function passkeySupported(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) return false
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
  } catch {
    return false
  }
}

function failure(error: unknown, fallback: string): PasskeyResult {
  const name = (error as { name?: string } | null)?.name
  const cancelled = name === 'NotAllowedError' || name === 'AbortError'
  return {
    ok: false,
    cancelled,
    message: cancelled ? 'Se canceló la huella. Puedes usar el código.' : fallback,
  }
}

/** Creates the passkey on this phone (asks for the fingerprint). */
export async function registerPasskey(): Promise<PasskeyResult> {
  const fallback = 'No se pudo activar la huella. Intenta de nuevo.'
  try {
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: random(32),
        rp: { name: 'Finanzas', id: location.hostname },
        user: { id: random(16), name: 'Finanzas', displayName: 'Desbloqueo de Finanzas' },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 }, // ES256
          { type: 'public-key', alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'discouraged', // not listed in the phone's passkey manager
        },
        attestation: 'none',
        timeout: TIMEOUT_MS,
      },
    })) as PublicKeyCredential | null
    if (!credential) return failure(null, fallback)
    write(toBase64Url(credential.rawId))
    return { ok: true }
  } catch (error) {
    return failure(error, fallback)
  }
}

/** Asks for the fingerprint of this device's passkey; ok only if the user was verified. */
export async function unlockWithPasskey(): Promise<PasskeyResult> {
  const fallback = 'No se pudo verificar la huella. Usa el código.'
  const id = read()
  if (!id) return failure(null, fallback)
  try {
    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: random(32),
        rpId: location.hostname,
        allowCredentials: [{ type: 'public-key', id: fromBase64Url(id), transports: ['internal'] }],
        userVerification: 'required',
        timeout: TIMEOUT_MS,
      },
    })) as PublicKeyCredential | null
    const response = assertion?.response as AuthenticatorAssertionResponse | undefined
    if (!assertion || !response || toBase64Url(assertion.rawId) !== id)
      return failure(null, fallback)
    if (!userVerified(response.authenticatorData)) return failure(null, fallback)
    return { ok: true }
  } catch (error) {
    return failure(error, fallback)
  }
}
