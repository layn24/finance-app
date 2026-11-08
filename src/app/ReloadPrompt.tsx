import { RefreshCw, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { applyUpdate, dismissUpdate, useNeedRefresh } from './updates'

/** Banner shown when a new version is waiting (registerType: 'prompt'). */
export function ReloadPrompt() {
  const needRefresh = useNeedRefresh()
  if (!needRefresh) return null

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border bg-card p-3 pl-4 shadow-lg lg:bottom-6"
    >
      <p className="flex-1 text-sm">Hay una nueva versión disponible.</p>
      <Button size="sm" onClick={applyUpdate}>
        <RefreshCw aria-hidden /> Actualizar
      </Button>
      <Button size="icon" variant="ghost" aria-label="Cerrar aviso" onClick={dismissUpdate}>
        <X aria-hidden />
      </Button>
    </div>
  )
}
