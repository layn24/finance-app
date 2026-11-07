import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ThemeSelector } from '@/features/settings/ThemeSelector'
import { PageHeader } from './PageHeader'

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Ajustes" />
      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>Apariencia</CardTitle>
          <CardDescription>
            Cuentas, categorías, seguridad y Gmail llegarán en próximas fases.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ThemeSelector />
        </CardContent>
      </Card>
    </>
  )
}
