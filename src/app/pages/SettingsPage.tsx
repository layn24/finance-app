import { ChevronRight, Mail, Shapes, Wallet, Wand2 } from 'lucide-react'
import { Link } from 'react-router'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { SecuritySettings } from '@/features/settings/SecuritySettings'
import { ThemeSelector } from '@/features/settings/ThemeSelector'
import { PageHeader } from './PageHeader'

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Ajustes" />
      <div className="flex max-w-xl flex-col gap-4">
        <Card className="divide-y overflow-hidden">
          {[
            { to: '/ajustes/cuentas', label: 'Cuentas', icon: Wallet },
            { to: '/ajustes/categorias', label: 'Categorías', icon: Shapes },
            { to: '/ajustes/reglas', label: 'Reglas de comercio', icon: Wand2 },
            { to: '/ajustes/gmail', label: 'Gmail', icon: Mail },
          ].map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex min-h-14 items-center gap-3 px-4 hover:bg-secondary"
            >
              <Icon className="size-5 text-primary" aria-hidden />
              <span className="flex-1 font-medium">{label}</span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </Link>
          ))}
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Seguridad</CardTitle>
            <CardDescription>
              Al cerrar sesión se borran los datos guardados en este dispositivo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SecuritySettings />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Apariencia</CardTitle>
            <CardDescription>Claro, oscuro o según el sistema.</CardDescription>
          </CardHeader>
          <CardContent>
            <ThemeSelector />
          </CardContent>
        </Card>
      </div>
    </>
  )
}
