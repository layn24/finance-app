import { Plus } from 'lucide-react'
import { Link, NavLink } from 'react-router'

import { useTypingFocus } from '@/hooks/useTypingFocus'
import { cn } from '@/lib/utils'
import { bottomNav, type NavItem } from './nav'

function Tab({ item }: { item: NavItem }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      className={({ isActive }) =>
        cn(
          'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[12px] font-medium transition-colors focus-visible:outline-sidebar-highlight',
          isActive
            ? 'font-semibold text-sidebar-foreground'
            : 'text-sidebar-muted hover:text-sidebar-foreground',
        )
      }
    >
      {({ isActive }) => (
        <>
          {/* Active tab: the icon sits on a Sarchí-yellow pill that grows in. */}
          <span
            className={cn(
              'flex h-7 w-12 items-center justify-center rounded-full transition-[background-color,transform] duration-300',
              isActive
                ? 'bg-sidebar-highlight text-sidebar-highlight-foreground motion-safe:scale-100'
                : 'motion-safe:scale-90',
            )}
          >
            <Icon className="size-5" aria-hidden />
          </span>
          <span>{item.label}</span>
        </>
      )}
    </NavLink>
  )
}

export function BottomNav() {
  // Hidden while typing so the on-screen keyboard + nav never cover the focused field.
  const typing = useTypingFocus()
  return (
    <nav
      aria-label="Navegación principal"
      hidden={typing}
      className="fixed inset-x-0 bottom-0 z-40 bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground lg:hidden dark:border-t dark:border-white/10"
    >
      <div className="mx-auto flex max-w-screen-md items-center gap-1 px-2">
        {bottomNav.left.map((item) => (
          <Tab key={item.to} item={item} />
        ))}
        <div className="flex flex-1 justify-center">
          <Link
            to="/nuevo"
            aria-label="Nuevo movimiento"
            className="-mt-7 flex size-15 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_8px_18px_-6px_rgb(27_20_20/0.55)] ring-[6px] ring-background transition-[transform,background-color] hover:bg-primary/90 focus-visible:outline-sidebar-highlight motion-safe:hover:scale-105 motion-safe:active:scale-95"
          >
            <Plus className="size-7" aria-hidden />
          </Link>
        </div>
        {bottomNav.right.map((item) => (
          <Tab key={item.to} item={item} />
        ))}
      </div>
    </nav>
  )
}
