import { Construction } from 'lucide-react'

import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from './PageHeader'

export function PlaceholderPage({ title, phase }: { title: string; phase: number }) {
  return (
    <>
      <PageHeader title={title} />
      <Card>
        <CardHeader className="flex-row items-center gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <Construction className="size-5" aria-hidden />
          </span>
          <div>
            <CardTitle>En construcción</CardTitle>
            <CardDescription>Esta pantalla llega en la fase {phase} del plan.</CardDescription>
          </div>
        </CardHeader>
      </Card>
    </>
  )
}
