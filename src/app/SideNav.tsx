import { Plus, Wallet } from 'lucide-react'
import { Link, NavLink } from 'react-router'

import { cn } from '@/lib/utils'
import { sideNav } from './nav'

/** Desktop navigation on carreta black (colors: --sidebar-* in index.css). */
export function SideNav() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 bg-sidebar p-4 text-sidebar-foreground lg:flex dark:border-r dark:border-white/10">
      <div className="flex items-center gap-3 px-2 pt-2">
        <span className="flex size-10 items-center justify-center rounded-xl bg-sidebar-highlight text-sidebar-highlight-foreground">
          <Wallet className="size-5" aria-hidden />
        </span>
        <span className="font-display text-xl font-extrabold tracking-tight">Finanzas</span>
      </div>
      <Link
        to="/nuevo"
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-[transform,background-color] duration-150 hover:bg-primary/90 focus-visible:outline-sidebar-highlight motion-safe:active:scale-[0.97]"
      >
        <Plus className="size-5" aria-hidden /> Nuevo movimiento
      </Link>
      <nav aria-label="Navegación principal" className="flex flex-col gap-1">
        {sideNav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'group flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors duration-200 focus-visible:outline-sidebar-highlight',
                isActive
                  ? 'bg-sidebar-active font-semibold text-sidebar-foreground'
                  : 'font-medium text-sidebar-muted hover:bg-sidebar-active hover:text-sidebar-foreground',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={cn(
                    'size-5 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5',
                    isActive && 'text-sidebar-highlight',
                  )}
                  aria-hidden
                />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
