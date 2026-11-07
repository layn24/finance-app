import { LoaderCircle, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

export function LoadingBlock() {
  return (
    <div role="status" className="flex justify-center py-10">
      <LoaderCircle className="size-6 animate-spin text-primary" aria-hidden />
      <span className="sr-only">Cargando…</span>
    </div>
  )
}

export function ErrorBlock({ onRetry }: { onRetry?: () => void }) {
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
