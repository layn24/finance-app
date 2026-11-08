import { CloudOff, CloudUpload } from 'lucide-react'
import { Link } from 'react-router'

import { useQueuedTransactions } from './queue'
import { useOfflineSync, useOnline } from './sync'

/** Connection status + pending queue, shown at the top of every screen of the unlocked app. */
export function OfflineBanner() {
  useOfflineSync()
  const online = useOnline()
  const queued = useQueuedTransactions()
  const waiting = queued.length
  if (online && waiting === 0) return null

  const count = `${waiting} ${waiting === 1 ? 'movimiento' : 'movimientos'}`
  return (
    <div
      role="status"
      className="mb-3 flex items-start gap-2 rounded-xl border border-amber-400 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-500/60 dark:bg-amber-950/40 dark:text-amber-100"
    >
      {online ? (
        <CloudUpload className="mt-0.5 size-4 shrink-0" aria-hidden />
      ) : (
        <CloudOff className="mt-0.5 size-4 shrink-0" aria-hidden />
      )}
      <p className="min-w-0 flex-1">
        {online ? (
          <>{count} por enviar. </>
        ) : (
          <>
            <strong>Sin conexión.</strong> Los movimientos nuevos se guardan en el teléfono y se
            envían al volver la señal.{waiting > 0 && <> {count} por enviar. </>}
          </>
        )}
        {waiting > 0 && (
          <Link to="/movimientos" className="font-medium underline">
            Ver
          </Link>
        )}
      </p>
    </div>
  )
}
