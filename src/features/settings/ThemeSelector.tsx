import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useState } from 'react'

import { getThemePreference, setThemePreference, type ThemePreference } from '@/lib/theme'
import { cn } from '@/lib/utils'

const options: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Oscuro', icon: Moon },
  { value: 'system', label: 'Sistema', icon: Monitor },
]

export function ThemeSelector() {
  const [pref, setPref] = useState<ThemePreference>(getThemePreference)

  return (
    <div role="radiogroup" aria-label="Tema" className="grid grid-cols-3 gap-2">
      {options.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={pref === value}
          onClick={() => {
            setThemePreference(value)
            setPref(value)
          }}
          className={cn(
            'flex min-h-11 items-center justify-center gap-2 rounded-xl border text-sm font-medium',
            pref === value
              ? 'border-primary bg-accent text-accent-foreground'
              : 'bg-card text-muted-foreground hover:text-foreground',
          )}
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </button>
      ))}
    </div>
  )
}
