import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import { NARROW_PAGE } from '@/lib/layout'
import { concealAmounts, revealAmounts, usePrivacy } from '@/lib/privacy'
import { cn } from '@/lib/utils'

/** "Modo privado": one tap shows the amounts for a while, another hides them again. */
function PrivacyToggle() {
  const { hidePref, hidden } = usePrivacy()
  if (!hidePref) return null
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={hidden ? 'Mostrar montos' : 'Ocultar montos'}
      onClick={hidden ? revealAmounts : concealAmounts}
    >
      {hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
    </Button>
  )
}

interface Props {
  title: string
  /** Read before the title by screen readers only (e.g. "Inicio" when the title is the month). */
  srPrefix?: string
  actions?: ReactNode
  /** Path for the back arrow (sub-pages). */
  back?: string
  /** Centered column on wide screens (single-form pages), aligned with the form below. */
  narrow?: boolean
}

export function PageHeader({ title, srPrefix, actions, back, narrow }: Props) {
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
        <h1 className="truncate text-[1.75rem] leading-tight font-extrabold outline-none lg:text-3xl">
          {srPrefix && <span className="sr-only">{srPrefix}, </span>}
          {title}
        </h1>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <PrivacyToggle />
        {actions}
      </div>
    </header>
  )
}
