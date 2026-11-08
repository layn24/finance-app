import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import { NARROW_PAGE } from '@/lib/layout'
import { cn } from '@/lib/utils'

interface Props {
  title: string
  actions?: ReactNode
  /** Path for the back arrow (sub-pages). */
  back?: string
  /** Centered column on wide screens (single-form pages), aligned with the form below. */
  narrow?: boolean
}

export function PageHeader({ title, actions, back, narrow }: Props) {
  return (
    <header
      className={cn(
        'mb-4 flex min-h-11 items-center justify-between gap-3 lg:mb-6',
        narrow && NARROW_PAGE,
      )}
    >
      <div className="flex min-w-0 items-center gap-1">
        {back && (
          <Button asChild variant="ghost" size="icon" className="-ml-2 shrink-0">
            <Link to={back} aria-label="Volver">
              <ArrowLeft aria-hidden />
            </Link>
          </Button>
        )}
        <h1 className="truncate text-2xl font-bold tracking-tight lg:text-3xl">{title}</h1>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}
