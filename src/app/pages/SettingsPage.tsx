import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { SecuritySettings } from '@/features/settings/SecuritySettings'
import { ThemeSelector } from '@/features/settings/ThemeSelector'
import { PageHeader } from './PageHeader'

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Ajustes" />
      <div className="flex max-w-xl flex-col gap-4">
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
            <CardDescription>
              Cuentas, categorías y Gmail llegarán en próximas fases.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ThemeSelector />
          </CardContent>
        </Card>
      </div>
    </>
  )
}
