import { supabase } from '@/lib/supabase'

/**
 * Fingerprint / screen-lock unlock with a passkey: a WebAuthn MFA factor in Supabase Auth.
 * The server checks the signature and issues a fresh aal2 session, exactly like a TOTP code
 * (RLS keeps requiring aal2). The private key never leaves the phone's secure hardware.
 *
 * A passkey belongs to one device, so this device remembers which factor it created
 * (only the factor id: not a secret). Other devices keep unlocking with the code.
 * Destructive actions ("Eliminar todos mis datos") still require a TOTP code.
 */
const KEY_FACTOR = 'passkey.factorId'

export type PasskeyResult = { ok: true } | { ok: false; cancelled: boolean; message: string }

function read(): string | null {
  try {
    return localStorage.getItem(KEY_FACTOR)
  } catch {
    return null
  }
}

function write(id: string | null): void {
  try {
    if (id === null) localStorage.removeItem(KEY_FACTOR)
    else localStorage.setItem(KEY_FACTOR, id)
  } catch {
    // Storage blocked: the passkey simply is not offered on this device.
  }
}

/** The factor this device registered, if any (not checked against the server). */
export const getDevicePasskey = (): string | null => read()

/** WebAuthn with a built-in authenticator (fingerprint, face or screen lock). */
export async function passkeySupported(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) return false
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
  } catch {
    return false
  }
}

/** The device's factor if it still exists and is verified on the server; forgets it if not. */
export async function getActivePasskey(): Promise<string | null> {
  const id = read()
  if (!id) return null
  const { data, error } = await supabase.auth.mfa.listFactors()
  if (error) return id // offline: let the attempt fail later with a clear message
  const found = data.all.some(
    (f) => f.id === id && f.factor_type === 'webauthn' && f.status === 'verified',
  )
  if (!found) write(null)
  return found ? id : null
}

// supabase-js defaults to roaming security keys (USB/NFC) and "preferred" verification.
// Here it must be this phone's own authenticator and always ask for the fingerprint (or the
// screen lock): presence alone must never unlock.
type WebAuthnApi = typeof supabase.auth.mfa.webauthn
const CREATE_OPTIONS: Parameters<WebAuthnApi['register']>[1] = {
  hints: ['client-device'],
  attestation: 'none',
  authenticatorSelection: {
    authenticatorAttachment: 'platform',
    userVerification: 'required',
    residentKey: 'preferred',
    requireResidentKey: false,
  },
}
// Merged over the server's options, which carry the challenge (the type wants it here too).
const REQUEST_OPTIONS = {
  hints: ['client-device'],
  userVerification: 'required',
} as Parameters<WebAuthnApi['authenticate']>[1]

function failure(error: unknown, fallback: string): PasskeyResult {
  const err = error as { name?: string; code?: string; cause?: { name?: string } } | null
  const cancelled =
    err?.code === 'ERROR_CEREMONY_ABORTED' ||
    err?.name === 'NotAllowedError' ||
    err?.cause?.name === 'NotAllowedError' ||
    err?.name === 'AbortError'
  return {
    ok: false,
    cancelled,
    message: cancelled ? 'Se canceló la huella. Puedes usar el código.' : fallback,
  }
}

async function webauthnFactors() {
  const { data, error } = await supabase.auth.mfa.listFactors()
  if (error) throw error
  return data.all.filter((f) => f.factor_type === 'webauthn')
}

/** Removes abandoned (unverified) passkey factors left by a cancelled registration. */
async function removeUnverified(): Promise<void> {
  for (const f of await webauthnFactors()) {
    if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id })
  }
}

/** Creates the passkey on this device (asks for the fingerprint). Needs an aal2 session. */
export async function registerPasskey(): Promise<PasskeyResult> {
  try {
    await removeUnverified()
    const previous = read()
    const known = new Set((await webauthnFactors()).map((f) => f.id))
    // Friendly names are unique per account: the date tells devices apart in the list.
    const { error } = await supabase.auth.mfa.webauthn.register(
      { friendlyName: `Huella ${new Date().toISOString().slice(0, 16).replace('T', ' ')}` },
      CREATE_OPTIONS,
    )
    if (error) {
      await removeUnverified().catch(() => {})
      return failure(error, 'No se pudo activar la huella. Intenta de nuevo.')
    }
    const created = (await webauthnFactors()).find(
      (f) => f.status === 'verified' && !known.has(f.id),
    )
    if (!created) return failure(null, 'No se pudo activar la huella. Intenta de nuevo.')
    write(created.id)
    // Re-activating on the same device replaces its old factor.
    if (previous && previous !== created.id)
      await supabase.auth.mfa.unenroll({ factorId: previous })
    return { ok: true }
  } catch (error) {
    return failure(error, 'No se pudo activar la huella. Intenta de nuevo.')
  }
}

/** Asks for the fingerprint and verifies it with the server (fresh aal2 session). */
export async function unlockWithPasskey(factorId: string): Promise<PasskeyResult> {
  try {
    const { error } = await supabase.auth.mfa.webauthn.authenticate({ factorId }, REQUEST_OPTIONS)
    if (error) return failure(error, 'No se pudo verificar la huella. Usa el código.')
    return { ok: true }
  } catch (error) {
    return failure(error, 'No se pudo verificar la huella. Usa el código.')
  }
}

/** Removes this device's passkey from the account. */
export async function removePasskey(): Promise<void> {
  const id = read()
  if (id) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: id })
    if (error && error.status !== 404) throw error
  }
  write(null)
}
