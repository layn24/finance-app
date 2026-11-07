import { useQuery } from '@tanstack/react-query'

import { clearLockState, markActivity } from '@/features/lock/lockStorage'
import { useAuth } from './auth-context'
import { AuthLayout } from './AuthLayout'
import { LogoutButton } from './LogoutButton'
import { getTotpFactorId, verifyTotp } from './mfa'
import { TotpCodeForm } from './TotpCodeForm'

export function MfaVerifyPage() {
  const { refresh } = useAuth()
  const factor = useQuery({ queryKey: ['auth', 'totp-factor'], queryFn: getTotpFactorId })

  return (
    <AuthLayout
      title="Verificación en dos pasos"
      description="Ingresa el código de 6 dígitos de tu app de autenticación."
      footer={<LogoutButton />}
    >
      {factor.isError && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          No se pudo cargar tu factor de verificación. Revisa tu conexión.
        </p>
      )}
      <TotpCodeForm
        submitLabel="Verificar"
        disabled={!factor.data}
        onSubmit={async (code) => {
          if (!factor.data) return 'Intenta de nuevo en un momento.'
          const result = await verifyTotp(factor.data, code)
          if (!result.ok) return result.message
          clearLockState()
          markActivity()
          await refresh()
          return null
        }}
      />
    </AuthLayout>
  )
}
