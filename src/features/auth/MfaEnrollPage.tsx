import { useQuery } from '@tanstack/react-query'
import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

import { FullScreenLoader } from '@/components/FullScreenLoader'
import { Button } from '@/components/ui/button'
import { clearLockState, markActivity } from '@/features/lock/lockStorage'
import { useAuth } from './auth-context'
import { AuthLayout } from './AuthLayout'
import { LogoutButton } from './LogoutButton'
import { startTotpEnrollment, verifyTotp } from './mfa'
import { TotpCodeForm } from './TotpCodeForm'

export function MfaEnrollPage() {
  const { refresh } = useAuth()
  const [copied, setCopied] = useState(false)
  // A query (not an effect) so StrictMode / re-renders never start two enrollments.
  const enrollment = useQuery({
    queryKey: ['auth', 'totp-enrollment'],
    queryFn: startTotpEnrollment,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  if (enrollment.isPending) return <FullScreenLoader />

  const footer = <LogoutButton />
  if (enrollment.isError) {
    return (
      <AuthLayout title="Verificación en dos pasos" footer={footer}>
        <div className="flex flex-col gap-4">
          <p role="alert" className="text-sm text-destructive">
            No se pudo iniciar la configuración. Revisa tu conexión e intenta de nuevo.
          </p>
          <Button onClick={() => void enrollment.refetch()}>Reintentar</Button>
        </div>
      </AuthLayout>
    )
  }

  const { factorId, qrCode, secret } = enrollment.data
  return (
    <AuthLayout
      title="Activa la verificación en dos pasos"
      description="Es obligatoria para proteger tus datos."
      footer={footer}
    >
      <ol className="flex flex-col gap-5 text-sm">
        <li className="flex flex-col gap-3">
          <p>
            <span className="font-semibold">1.</span> Escanea este código con tu app de
            autenticación (Google Authenticator, Aegis, 1Password…).
          </p>
          <img
            src={qrCode}
            alt="Código QR para la app de autenticación"
            width={200}
            height={200}
            className="mx-auto size-[200px] rounded-xl bg-white p-2"
          />
          <details className="rounded-xl bg-secondary px-3 py-2">
            <summary className="flex min-h-11 cursor-pointer items-center font-medium">
              ¿No puedes escanearlo? Usa la clave
            </summary>
            <div className="flex items-center gap-2 pb-2">
              <code className="flex-1 font-mono text-sm break-all">
                {secret.match(/.{1,4}/g)?.join(' ')}
              </code>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={copied ? 'Clave copiada' : 'Copiar clave'}
                onClick={async () => {
                  await navigator.clipboard.writeText(secret)
                  setCopied(true)
                }}
              >
                {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
              </Button>
            </div>
          </details>
        </li>
        <li className="flex flex-col gap-3">
          <p>
            <span className="font-semibold">2.</span> Escribe el código que muestra la app.
          </p>
          <TotpCodeForm
            submitLabel="Activar"
            onSubmit={async (code) => {
              const result = await verifyTotp(factorId, code)
              if (!result.ok) return result.message
              clearLockState()
              markActivity()
              await refresh()
              return null
            }}
          />
        </li>
      </ol>
    </AuthLayout>
  )
}
