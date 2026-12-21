import { ChevronRight, Mail, Repeat, Shapes, Wallet, Wand2 } from 'lucide-react'
import { Link } from 'react-router'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DeleteAllData } from '@/features/settings/DeleteAllData'
import { ExportData } from '@/features/settings/ExportData'
import { SecuritySettings } from '@/features/settings/SecuritySettings'
import { ThemeSelector } from '@/features/settings/ThemeSelector'
import { LIST_GRID, LIST_ITEM } from '@/lib/layout'
import { cn } from '@/lib/utils'
import { PageHeader } from './PageHeader'

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Ajustes" />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <Card className={cn(LIST_GRID, 'lg:col-span-2 xl:grid-cols-4')}>
          {[
            { to: '/ajustes/cuentas', label: 'Cuentas', icon: Wallet },
            { to: '/ajustes/categorias', label: 'Categorías', icon: Shapes },
            { to: '/ajustes/recurrentes', label: 'Recurrentes', icon: Repeat },
            { to: '/ajustes/reglas', label: 'Reglas de comercio', icon: Wand2 },
            { to: '/ajustes/gmail', label: 'Gmail', icon: Mail },
          ].map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className={cn('flex min-h-14 items-center gap-3 px-4 hover:bg-secondary', LIST_ITEM)}
            >
              <Icon className="size-5 text-foreground" aria-hidden />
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
        <Card>
          <CardHeader>
            <CardTitle>Tus datos</CardTitle>
            <CardDescription>Descarga una copia en este dispositivo.</CardDescription>
          </CardHeader>
          <CardContent>
            <ExportData />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Eliminar datos</CardTitle>
            <CardDescription>Empieza de cero sin perder tu acceso.</CardDescription>
          </CardHeader>
          <CardContent>
            <DeleteAllData />
          </CardContent>
        </Card>
      </div>
    </>
  )
}
