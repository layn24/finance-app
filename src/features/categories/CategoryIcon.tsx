import { Ellipsis } from 'lucide-react'

import { cn } from '@/lib/utils'
import { CATEGORY_ICONS } from './icons'

interface Props {
  icon: string | null | undefined
  color: string | null | undefined
  className?: string
}

/** Category icon on a tinted circle of its color. */
export function CategoryIcon({ icon, color, className }: Props) {
  const Icon = CATEGORY_ICONS[icon ?? ''] ?? Ellipsis
  return (
    <span
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-xl text-white',
        className,
      )}
      style={{ backgroundColor: color ?? '#64748B' }}
    >
      <Icon className="size-5" aria-hidden />
    </span>
  )
}
