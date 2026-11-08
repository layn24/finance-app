import { CloudOff, LoaderCircle, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useOnline } from '@/hooks/useOnline'

/**
 * Without connection, queries pause instead of failing: show why nothing loads (and that it
 * will load by itself) instead of an endless spinner.
 */
export function OfflineBlock() {
  return (
    <Card role="status" className="flex flex-col items-center gap-2 p-6 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
        <CloudOff className="size-6" aria-hidden />
      </span>
      <p className="font-medium">Sin conexión a internet</p>
      <p className="text-sm text-muted-foreground">
        Estos datos no se pueden cargar sin conexión. Se cargarán solos cuando vuelva la señal.
      </p>
    </Card>
  )
}

export function LoadingBlock() {
  const online = useOnline()
  if (!online) return <OfflineBlock />
  return (
    <div role="status" className="flex justify-center py-10">
      <LoaderCircle className="size-6 animate-spin text-primary-ink" aria-hidden />
      <span className="sr-only">Cargando…</span>
    </div>
  )
}

export function ErrorBlock({ onRetry }: { onRetry?: () => void }) {
  const online = useOnline()
  if (!online) return <OfflineBlock />
  return (
    <Card role="alert" className="flex flex-col items-center gap-3 p-6 text-center">
      <p className="text-sm text-muted-foreground">
        No se pudieron cargar los datos. Revisa tu conexión.
      </p>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </Card>
  )
}

export function EmptyBlock({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
}) {
  return (
    <Card className="flex flex-col items-center gap-3 p-6 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
        <Icon className="size-6" aria-hidden />
      </span>
      <p className="font-medium">{title}</p>
      {children}
    </Card>
  )
}
