import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Fingerprint, Lock, TriangleAlert } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/auth-context'
import { LogoutButton } from '@/features/auth/LogoutButton'
import {
  getActivePasskey,
  passkeySupported,
  registerPasskey,
  removePasskey,
} from '@/features/auth/passkey'
import { useLock } from '@/features/lock/lock-context'
import {
  getLockTimeout,
  LOCK_TIMEOUT_OPTIONS,
  NEVER_LOCK,
  setLockTimeout,
  type LockTimeoutMinutes,
} from '@/features/lock/lockStorage'
import { setHideAmounts, usePrivacy } from '@/lib/privacy'
import { cn } from '@/lib/utils'

/** "Modo privado": the preference stays on this device; the eye in each header reveals. */
function PrivateModeSwitch() {
  const { hidePref } = usePrivacy()
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <p id="private-mode-label" className="text-sm font-medium">
          Ocultar montos
        </p>
        <p id="private-mode-hint" className="text-sm text-muted-foreground">
          Muestra ₡ •••• en vez de las cifras. Toca el ojo arriba para verlas 30 segundos.
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={hidePref}
        aria-labelledby="private-mode-label"
        aria-describedby="private-mode-hint"
        onClick={() => setHideAmounts(!hidePref)}
        className="flex min-h-11 min-w-14 shrink-0 items-center justify-center"
      >
        <span
          aria-hidden
          className={cn(
            'flex h-7 w-12 items-center rounded-full border-2 p-0.5 transition-colors',
            hidePref ? 'border-primary bg-primary' : 'border-input bg-muted',
          )}
        >
          <span
            className={cn(
              'size-5 rounded-full bg-card shadow-sm transition-transform motion-reduce:transition-none',
              hidePref && 'translate-x-5',
            )}
          />
        </span>
      </button>
    </div>
  )
}

/** Fingerprint unlock for this device (a passkey; the code keeps working everywhere). */
function PasskeySetting() {
  const qc = useQueryClient()
  const status = useQuery({
    queryKey: ['auth', 'passkey-setting'],
    queryFn: async () => ({
      supported: await passkeySupported(),
      factorId: await getActivePasskey(),
    }),
  })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  if (!status.data) return null
  const { supported, factorId } = status.data
  const active = Boolean(factorId)

  const run = async (action: () => Promise<string | null>) => {
    setBusy(true)
    setMessage(null)
    try {
      setMessage(await action())
    } catch {
      setMessage('No se pudo completar. Revisa tu conexión.')
    } finally {
      setBusy(false)
      await qc.invalidateQueries({ queryKey: ['auth'] })
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-medium">Desbloquear con huella</p>
        <p id="passkey-hint" className="text-sm text-muted-foreground">
          {!supported
            ? 'Este dispositivo no tiene huella ni bloqueo de pantalla compatible. Sigue usando el código.'
            : active
              ? 'Activado en este dispositivo. El código sigue sirviendo, y se pide siempre para eliminar tus datos.'
              : 'Usa la huella (o el bloqueo de pantalla) de este teléfono en vez del código al desbloquear.'}
        </p>
      </div>
      {supported && (
        <div>
          {active ? (
            <Button
              variant="outline"
              disabled={busy}
              aria-describedby="passkey-hint"
              onClick={() =>
                run(async () => {
                  await removePasskey()
                  return 'Huella desactivada en este dispositivo.'
                })
              }
            >
              <Fingerprint aria-hidden />
              Quitar huella
            </Button>
          ) : (
            <Button
              variant="outline"
              disabled={busy}
              aria-describedby="passkey-hint"
              onClick={() =>
                run(async () => {
                  const result = await registerPasskey()
                  return result.ok
                    ? 'Huella activada. Úsala la próxima vez que se bloquee.'
                    : result.message
                })
              }
            >
              <Fingerprint aria-hidden />
              {busy ? 'Esperando la huella…' : 'Activar huella'}
            </Button>
          )}
        </div>
      )}
      {message && (
        <p role="status" className="text-sm text-muted-foreground">
          {message}
        </p>
      )}
    </div>
  )
}

export function SecuritySettings() {
  const { email } = useAuth()
  const { lock } = useLock()
  const [timeout, setTimeoutPref] = useState<LockTimeoutMinutes>(getLockTimeout)

  return (
    <div className="flex flex-col gap-5">
      {email && (
        <p className="text-sm text-muted-foreground">
          Sesión iniciada como <span className="font-medium text-foreground">{email}</span>
        </p>
      )}
      <div className="flex flex-col gap-2">
        <p id="lock-timeout-label" className="text-sm font-medium">
          Bloquear tras inactividad
        </p>
        <div
          role="radiogroup"
          aria-labelledby="lock-timeout-label"
          className="grid grid-cols-3 gap-2"
        >
          {LOCK_TIMEOUT_OPTIONS.map((min) => (
            <button
              key={min}
              type="button"
              role="radio"
              aria-checked={timeout === min}
              onClick={() => {
                setLockTimeout(min)
                setTimeoutPref(min)
              }}
              className={cn(
                'min-h-11 rounded-xl border text-sm font-medium tabular-nums',
                timeout === min
                  ? 'border-primary bg-accent text-accent-foreground'
                  : 'bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              {min === NEVER_LOCK ? 'Nunca' : `${min} min`}
            </button>
          ))}
        </div>
        {timeout === NEVER_LOCK && (
          <p
            role="status"
            className="flex gap-2 rounded-xl border border-warning-border bg-warning-surface p-3 text-sm text-warning-surface-foreground"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            La app no se bloqueará sola. Úsalo solo mientras pruebas y vuelve a 5 min antes de
            usarla con normalidad.
          </p>
        )}
      </div>
      <PasskeySetting />
      <PrivateModeSwitch />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={lock}>
          <Lock aria-hidden />
          Bloquear ahora
        </Button>
        <LogoutButton variant="outline" className="text-destructive" />
      </div>
    </div>
  )
}
