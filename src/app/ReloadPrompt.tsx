import { RefreshCw, X } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'

import { Button } from '@/components/ui/button'

const UPDATE_INTERVAL_MS = 60 * 60 * 1000

/**
 * Shows a banner when a new version is available (registerType: 'prompt').
 * An installed PWA can stay alive in the background for days, so besides the check on load
 * it also looks for updates whenever the app becomes visible again and once an hour.
 */
export function ReloadPrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      const check = () => {
        if (navigator.onLine) void registration.update().catch(() => {})
      }
      setInterval(check, UPDATE_INTERVAL_MS)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
    },
  })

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
