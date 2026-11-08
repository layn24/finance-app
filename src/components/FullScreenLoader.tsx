import { LoaderCircle } from 'lucide-react'

export function FullScreenLoader() {
  return (
    <div role="status" className="flex min-h-dvh items-center justify-center">
      <LoaderCircle className="size-8 animate-spin text-primary-ink" aria-hidden />
      <span className="sr-only">Cargando…</span>
    </div>
  )
}
