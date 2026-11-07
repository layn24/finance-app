import { RefreshCw, X } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'

import { Button } from '@/components/ui/button'

/** Shows a banner when a new version is available (registerType: 'prompt'). */
export function ReloadPrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border bg-card p-3 pl-4 shadow-lg lg:bottom-6"
    >
      <p className="flex-1 text-sm">Hay una nueva versión disponible.</p>
      <Button size="sm" onClick={() => void updateServiceWorker(true)}>
        <RefreshCw aria-hidden /> Actualizar
      </Button>
      <Button
        size="icon"
        variant="ghost"
        aria-label="Cerrar aviso"
        onClick={() => setNeedRefresh(false)}
      >
        <X aria-hidden />
      </Button>
    </div>
  )
}
