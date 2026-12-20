import { Lock, TriangleAlert } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/auth-context'
import { LogoutButton } from '@/features/auth/LogoutButton'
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
            className="flex gap-2 rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-500/60 dark:bg-amber-950/40 dark:text-amber-100"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            La app no se bloqueará sola. Úsalo solo mientras pruebas y vuelve a 5 min antes de
            usarla con normalidad.
          </p>
        )}
      </div>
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
