import { LogOut } from 'lucide-react'
import { useState, type ComponentProps } from 'react'

import { Button } from '@/components/ui/button'
import { signOutAndClear } from './signOut'

export function LogoutButton(props: Omit<ComponentProps<typeof Button>, 'onClick'>) {
  const [pending, setPending] = useState(false)
  return (
    <Button
      variant="ghost"
      {...props}
      disabled={pending || props.disabled}
      onClick={async () => {
        setPending(true)
        try {
          await signOutAndClear()
        } finally {
          setPending(false)
        }
      }}
    >
      <LogOut aria-hidden />
      Cerrar sesión
    </Button>
  )
}
