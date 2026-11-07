import { Check } from 'lucide-react'

import { cn } from '@/lib/utils'

const SWATCHES = [
  '#0F766E',
  '#16A34A',
  '#2563EB',
  '#0891B2',
  '#7C3AED',
  '#DB2777',
  '#DC2626',
  '#EA580C',
  '#CA8A04',
  '#64748B',
] as const

interface Props {
  value: string | null
  onChange: (color: string) => void
  labelledBy: string
}

export function ColorSwatches({ value, onChange, labelledBy }: Props) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="flex flex-wrap gap-1">
      {SWATCHES.map((color) => {
        const selected = value?.toUpperCase() === color
        return (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`Color ${color}`}
            onClick={() => onChange(color)}
            className="flex size-11 items-center justify-center rounded-full"
          >
            <span
              className={cn(
                'flex size-8 items-center justify-center rounded-full text-white',
                selected && 'ring-2 ring-foreground ring-offset-2 ring-offset-card',
              )}
              style={{ backgroundColor: color }}
            >
              {selected && <Check className="size-4" aria-hidden />}
            </span>
          </button>
        )
      })}
    </div>
  )
}
