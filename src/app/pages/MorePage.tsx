import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'

import { Card } from '@/components/ui/card'
import { LogoutButton } from '@/features/auth/LogoutButton'
import { secondaryNav } from '../nav'
import { PageHeader } from './PageHeader'

export function MorePage() {
  return (
    <>
      <PageHeader title="Más" />
      <Card className="divide-y overflow-hidden">
        {secondaryNav.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex min-h-14 items-center gap-3 px-4 hover:bg-secondary"
          >
            <Icon className="size-5 text-foreground" aria-hidden />
            <span className="flex-1 font-medium">{label}</span>
            <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
          </Link>
        ))}
      </Card>
      <Card className="mt-4 overflow-hidden">
        <LogoutButton className="min-h-14 w-full justify-start gap-3 rounded-none px-4 text-base text-destructive" />
      </Card>
    </>
  )
}
