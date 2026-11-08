import { LogOut } from 'lucide-react'
import { useState, type ComponentProps } from 'react'

import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { useQueuedTransactions } from '@/features/offline/queue'
import { signOutAndClear } from './signOut'

export function LogoutButton(props: Omit<ComponentProps<typeof Button>, 'onClick'>) {
  const [pending, setPending] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const queued = useQueuedTransactions().length

  const signOut = async () => {
    setPending(true)
    try {
      await signOutAndClear()
    } finally {
      setPending(false)
      setConfirm(false)
    }
  }

  return (
    <>
      <Button
        variant="ghost"
        {...props}
        disabled={pending || props.disabled}
        // Signing out wipes this device's data, including movements not sent yet.
        onClick={() => (queued > 0 ? setConfirm(true) : void signOut())}
      >
        <LogOut aria-hidden />
        Cerrar sesión
      </Button>
      <ConfirmDialog
        open={confirm}
        title="Hay movimientos sin enviar"
        description={`${queued} ${queued === 1 ? 'movimiento guardado' : 'movimientos guardados'} en este teléfono todavía no ${queued === 1 ? 'llegó' : 'llegaron'} al servidor. Si cierras sesión ahora, se perderán.`}
        confirmLabel="Cerrar sesión igual"
        destructive
        pending={pending}
        onCancel={() => setConfirm(false)}
        onConfirm={() => void signOut()}
      />
    </>
  )
}
