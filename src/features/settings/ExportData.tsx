import { Download, LoaderCircle } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { toLocalDateKey } from '@/lib/dates'
import { downloadText } from '@/lib/download'
import { buildAllTransactionsCsv, buildFullExport } from './dataExport'

const FORMATS = [
  {
    id: 'json',
    label: 'Todo (JSON)',
    filename: 'finanzas',
    type: 'application/json',
    build: () => buildFullExport(),
  },
  {
    id: 'csv',
    label: 'Movimientos (CSV)',
    filename: 'movimientos',
    type: 'text/csv',
    build: buildAllTransactionsCsv,
  },
] as const

type FormatId = (typeof FORMATS)[number]['id']

export function ExportData() {
  const [busy, setBusy] = useState<FormatId | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const run = async ({ id, filename, type, build }: (typeof FORMATS)[number]) => {
    setBusy(id)
    setMessage(null)
    try {
      const text = await build()
      downloadText(`${filename}-${toLocalDateKey(new Date())}.${id}`, text, type)
      setMessage({ ok: true, text: 'Archivo generado. Búscalo en tus descargas.' })
    } catch {
      setMessage({ ok: false, text: 'No se pudo exportar. Revisa tu conexión.' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {FORMATS.map((format) => (
          <Button
            key={format.id}
            variant="outline"
            disabled={busy !== null}
            onClick={() => run(format)}
          >
            {busy === format.id ? (
              <LoaderCircle className="animate-spin" aria-hidden />
            ) : (
              <Download aria-hidden />
            )}
            {format.label}
          </Button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        El archivo no va cifrado: guárdalo en un lugar seguro. No incluye los movimientos que aún
        están sin sincronizar en este dispositivo.
      </p>
      {message && (
        <p
          role={message.ok ? 'status' : 'alert'}
          className={message.ok ? 'text-sm' : 'text-sm text-destructive'}
        >
          {message.text}
        </p>
      )}
    </div>
  )
}
