import { Plus, Wallet } from 'lucide-react'
import { Link, NavLink } from 'react-router'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { sideNav } from './nav'

export function SideNav() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r bg-card p-4 lg:flex">
      <div className="flex items-center gap-2 px-2 pt-2 text-lg font-semibold">
        <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Wallet className="size-5" aria-hidden />
        </span>
        Finanzas
      </div>
      <Button asChild size="lg">
        <Link to="/nuevo">
          <Plus aria-hidden /> Nuevo movimiento
        </Link>
      </Button>
      <nav aria-label="Navegación principal" className="flex flex-col gap-1">
        {sideNav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'group flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200',
                isActive
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
              )
            }
          >
            <Icon
              className="size-5 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5"
              aria-hidden
            />
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
