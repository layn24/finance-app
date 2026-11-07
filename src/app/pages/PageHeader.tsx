import type { ReactNode } from 'react'

export function PageHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <header className="mb-4 flex min-h-11 items-center justify-between gap-3 lg:mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {actions}
    </header>
  )
}
