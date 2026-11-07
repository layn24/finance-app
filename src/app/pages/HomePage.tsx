import { ArrowDownRight, ArrowUpRight } from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatMoney } from '@/lib/money'
import { PageHeader } from './PageHeader'

export function HomePage() {
  return (
    <>
      <PageHeader title="Inicio" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardDescription>Saldo del mes</CardDescription>
            <CardTitle className="tabular text-3xl">{formatMoney(0, 'CRC')}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Los datos reales aparecerán al conectar Supabase (fases 2–4).
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1">
              <ArrowUpRight className="size-4 text-income" aria-hidden /> Ingresos
            </CardDescription>
            <CardTitle className="tabular text-xl text-income">{formatMoney(0, 'CRC')}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1">
              <ArrowDownRight className="size-4 text-expense" aria-hidden /> Gastos
            </CardDescription>
            <CardTitle className="tabular text-xl text-expense">{formatMoney(0, 'CRC')}</CardTitle>
          </CardHeader>
        </Card>
      </div>
    </>
  )
}
