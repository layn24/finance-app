import type { AuthError } from '@supabase/supabase-js'

import { supabase } from '@/lib/supabase'

export type VerifyResult =
  { ok: true } | { ok: false; reason: 'invalid' | 'rateLimited' | 'network'; message: string }

function toVerifyError(error: AuthError): Extract<VerifyResult, { ok: false }> {
  if (error.status === 429)
    return {
      ok: false,
      reason: 'rateLimited',
      message: 'Demasiados intentos. Espera unos minutos.',
    }
  if (error.code === 'mfa_verification_failed' || error.status === 422 || error.status === 400)
    return { ok: false, reason: 'invalid', message: 'Código incorrecto o vencido.' }
  return { ok: false, reason: 'network', message: 'No se pudo verificar. Revisa tu conexión.' }
}

/** First verified TOTP factor of the signed-in user. */
export async function getTotpFactorId(): Promise<string> {
  const { data, error } = await supabase.auth.mfa.listFactors()
  if (error) throw error
  const factor = data.totp[0]
  if (!factor) throw new Error('No hay un factor TOTP verificado.')
  return factor.id
}

export async function verifyTotp(factorId: string, code: string): Promise<VerifyResult> {
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code })
  return error ? toVerifyError(error) : { ok: true }
}

export interface TotpEnrollment {
  factorId: string
  qrCode: string
  secret: string
}

/** Removes abandoned (unverified) TOTP factors and starts a fresh enrollment. */
export async function startTotpEnrollment(): Promise<TotpEnrollment> {
  const { data: list, error: listError } = await supabase.auth.mfa.listFactors()
  if (listError) throw listError
  for (const f of list.all) {
    if (f.factor_type === 'totp' && f.status === 'unverified') {
      const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id })
      if (error) throw error
    }
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'Finanzas',
    issuer: 'Finanzas Personales',
  })
  if (error) throw error
  const qr = data.totp.qr_code
  return {
    factorId: data.id,
    qrCode: qr.startsWith('data:') ? qr : `data:image/svg+xml;utf-8,${qr}`,
    secret: data.totp.secret,
  }
}
