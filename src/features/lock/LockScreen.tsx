import { useQuery } from '@tanstack/react-query'
import { Fingerprint, Lock } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'

import { AuthLayout } from '@/features/auth/AuthLayout'
import { LogoutButton } from '@/features/auth/LogoutButton'
import { getTotpFactorId, verifyTotp } from '@/features/auth/mfa'
import { getActivePasskey, passkeySupported, unlockWithPasskey } from '@/features/auth/passkey'
import { signOutAndClear } from '@/features/auth/signOut'
import { TotpCodeForm } from '@/features/auth/TotpCodeForm'
import { getFailedAttempts, MAX_UNLOCK_ATTEMPTS, setFailedAttempts } from './lockStorage'

/** "Desbloquear con huella" when this device registered a passkey (Ajustes → Seguridad). */
function PasskeyUnlock({ factorId, onUnlock }: { factorId: string; onUnlock: () => void }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  return (
    <div className="mb-6 flex flex-col gap-2">
      <Button
        size="lg"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          setMessage(null)
          const result = await unlockWithPasskey(factorId)
          setBusy(false)
          if (result.ok) {
            setFailedAttempts(0)
            onUnlock()
          } else setMessage(result.message)
        }}
      >
        <Fingerprint aria-hidden />
        {busy ? 'Esperando la huella…' : 'Desbloquear con huella'}
      </Button>
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      <p className="text-center text-sm text-muted-foreground">o escribe el código</p>
    </div>
  )
}

/**
 * Unlock with the fingerprint (passkey, if this device has one) or a fresh TOTP code (no extra
 * PIN to remember or store). After MAX_UNLOCK_ATTEMPTS wrong codes the session is revoked.
 */
export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const factor = useQuery({ queryKey: ['auth', 'totp-factor'], queryFn: getTotpFactorId })
  const passkey = useQuery({
    queryKey: ['auth', 'passkey'],
    queryFn: async () => ((await passkeySupported()) ? await getActivePasskey() : null),
  })

  return (
    <AuthLayout
      title="App bloqueada"
      description={
        <span className="inline-flex items-center gap-1">
          <Lock className="size-4" aria-hidden />
          {passkey.data
            ? 'Usa tu huella o el código de tu app de autenticación.'
            : 'Ingresa el código de tu app de autenticación para continuar.'}
        </span>
      }
      footer={<LogoutButton />}
    >
      {factor.isError && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          No se pudo cargar tu factor de verificación. Revisa tu conexión.
        </p>
      )}
      {passkey.data && <PasskeyUnlock factorId={passkey.data} onUnlock={onUnlock} />}
      <TotpCodeForm
        submitLabel="Desbloquear"
        disabled={!factor.data}
        onSubmit={async (code) => {
          if (!factor.data) return 'Intenta de nuevo en un momento.'
          const result = await verifyTotp(factor.data, code)
          if (result.ok) {
            setFailedAttempts(0)
            onUnlock()
            return null
          }
          if (result.reason !== 'invalid') return result.message
          const failed = getFailedAttempts() + 1
          if (failed >= MAX_UNLOCK_ATTEMPTS) {
            await signOutAndClear()
            return 'Demasiados intentos fallidos. Se cerró la sesión.'
          }
          setFailedAttempts(failed)
          const left = MAX_UNLOCK_ATTEMPTS - failed
          return `${result.message} Te quedan ${left} ${left === 1 ? 'intento' : 'intentos'}.`
        }}
      />
    </AuthLayout>
  )
}
