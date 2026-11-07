import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'

interface Props {
  title: string
  actions?: ReactNode
  /** Path for the back arrow (sub-pages). */
  back?: string
}

export function PageHeader({ title, actions, back }: Props) {
  return (
    <header className="mb-4 flex min-h-11 items-center justify-between gap-3 lg:mb-6">
      <div className="flex min-w-0 items-center gap-1">
        {back && (
          <Button asChild variant="ghost" size="icon" className="-ml-2 shrink-0">
            <Link to={back} aria-label="Volver">
              <ArrowLeft aria-hidden />
            </Link>
          </Button>
        )}
        <h1 className="truncate text-2xl font-semibold tracking-tight">{title}</h1>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}
