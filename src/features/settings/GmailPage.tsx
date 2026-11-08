import { Check, Copy, KeyRound, RefreshCw, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { PageHeader } from '@/app/pages/PageHeader'
import { ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useIngestLog, type IngestLogEntry } from '@/features/review/api'
import { formatDate } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { newIngestSecret } from './secret'

const RESULT_LABEL: Record<IngestLogEntry['result'], string> = {
  created: 'Importado',
  duplicate: 'Repetido',
  unparsed: 'No reconocido',
  rejected: 'Rechazado',
  error: 'Error',
}

const timeFmt = new Intl.DateTimeFormat('es-CR', {
  timeZone: 'America/Costa_Rica',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
})

export function GmailPage() {
  const log = useIngestLog(50)

  return (
    <>
      <PageHeader title="Gmail" back="/ajustes" />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="lg:row-span-2">
          <StatusCard
            log={log.data}
            pending={log.isPending}
            failed={log.isError}
            onRetry={() => void log.refetch()}
          />
        </div>
        <SecretCard />
        <SetupCard />
      </div>
    </>
  )
}

function StatusCard({
  log,
  pending,
  failed,
  onRetry,
}: {
  log:
    | Pick<IngestLogEntry, 'id' | 'received_at' | 'sender_domain' | 'result' | 'parser_id'>[]
    | undefined
  pending: boolean
  failed: boolean
  onRetry: () => void
}) {
  // Cutoff fixed when the card mounts (renders must stay pure).
  const [since] = useState(() => Date.now() - 30 * 86_400_000)
  if (pending) return <LoadingBlock />
  if (failed) return <ErrorBlock onRetry={onRetry} />
  const entries = log ?? []
  const last = entries[0]
  const recent = entries.filter((e) => Date.parse(e.received_at) >= since)
  const count = (r: IngestLogEntry['result']) => recent.filter((e) => e.result === r).length

  return (
    <Card>
      <CardHeader>
        <CardTitle>Estado</CardTitle>
        <CardDescription>
          {last
            ? `Última sincronización: ${timeFmt.format(new Date(last.received_at))}`
            : 'Todavía no ha llegado ningún comprobante.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(['created', 'unparsed', 'duplicate', 'error'] as const).map((r) => (
            <div key={r} className="rounded-xl bg-secondary px-3 py-2">
              <dt className="text-xs text-muted-foreground">{RESULT_LABEL[r]} · 30 días</dt>
              <dd className="tabular text-xl font-semibold">
                {count(r) + (r === 'error' ? count('rejected') : 0)}
              </dd>
            </div>
          ))}
        </dl>
        {count('unparsed') > 0 && (
          <Button asChild variant="outline" className="self-start">
            <Link to="/revisar">Ver en «Por revisar»</Link>
          </Button>
        )}
        {entries.length > 0 && (
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">
              Últimos {Math.min(entries.length, 50)} comprobantes
            </summary>
            <ul className="divide-y text-sm">
              {entries.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate">
                    {e.sender_domain ?? '—'}
                    <span className="text-muted-foreground"> · {formatDate(e.received_at)}</span>
                  </span>
                  <span
                    className={cn(
                      'shrink-0 font-medium',
                      (e.result === 'error' || e.result === 'rejected') && 'text-destructive',
                    )}
                  >
                    {RESULT_LABEL[e.result]}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </CardContent>
    </Card>
  )
}

function SecretCard() {
  const [secret, setSecret] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const copy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text)
    setCopied(key)
  }
  const cliCommand = secret ? `supabase secrets set INGEST_HMAC_SECRET=${secret}` : ''

  return (
    <Card>
      <CardHeader>
        <CardTitle>Secreto de firma</CardTitle>
        <CardDescription>
          Apps Script firma cada comprobante con este secreto y Supabase verifica la firma. No se
          guarda en la app: vive solo en Supabase y en tu Apps Script.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!secret ? (
          <Button
            variant="outline"
            className="self-start"
            onClick={() => {
              setCopied(null)
              setSecret(newIngestSecret())
            }}
          >
            <RefreshCw aria-hidden /> Generar secreto nuevo (rotar)
          </Button>
        ) : (
          <>
            <p
              role="status"
              className="flex gap-2 rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-500/60 dark:bg-amber-950/40 dark:text-amber-100"
            >
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              Cópialo ahora: no se vuelve a mostrar. Hasta que lo pongas en los dos lugares, los
              comprobantes nuevos serán rechazados.
            </p>
            <ol className="flex flex-col gap-4 text-sm">
              <li className="flex flex-col gap-2">
                <span>
                  <strong>1.</strong> En tu computadora, en la carpeta del proyecto:
                </span>
                <CopyRow
                  label="Copiar comando de Supabase"
                  text={cliCommand}
                  copied={copied === 'cli'}
                  onCopy={() => copy('cli', cliCommand)}
                />
              </li>
              <li className="flex flex-col gap-2">
                <span>
                  <strong>2.</strong> En Apps Script → Project Settings → Script Properties, cambia{' '}
                  <code>INGEST_SECRET</code> por:
                </span>
                <CopyRow
                  label="Copiar secreto"
                  text={secret}
                  copied={copied === 'secret'}
                  onCopy={() => copy('secret', secret)}
                />
              </li>
            </ol>
            <Button variant="ghost" className="self-start" onClick={() => setSecret(null)}>
              <Check aria-hidden /> Listo, ya lo cambié
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  )
}

function CopyRow({
  label,
  text,
  copied,
  onCopy,
}: {
  label: string
  text: string
  copied: boolean
  onCopy: () => void
}) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-secondary p-1 pl-3">
      <code className="min-w-0 flex-1 font-mono text-xs break-all">{text}</code>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={copied ? 'Copiado' : label}
        onClick={onCopy}
      >
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      </Button>
    </div>
  )
}

function SetupCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="size-5 text-muted-foreground" aria-hidden /> Cómo funciona
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
          <li>
            En Gmail, un filtro por remitente (tu banco, SINPE, tiendas) pone la etiqueta{' '}
            <code>finanzas/comprobantes</code>.
          </li>
          <li>
            Cada 30 minutos, un Apps Script en <strong>tu</strong> cuenta lee esos correos, extrae
            monto, comercio, fecha y últimos 4 dígitos, y envía solo eso, firmado. El cuerpo del
            correo nunca sale de Google.
          </li>
          <li>
            Aquí aparecen en{' '}
            <Link to="/revisar" className="text-primary-ink underline">
              Por revisar
            </Link>
            . Las{' '}
            <Link to="/ajustes/reglas" className="text-primary-ink underline">
              reglas de comercio
            </Link>{' '}
            les ponen categoría (y pueden confirmarlos solos).
          </li>
        </ol>
        <p className="mt-3 text-sm text-muted-foreground">
          Guía de instalación paso a paso: <code>integraciones/gmail-apps-script/README.md</code>.
        </p>
      </CardContent>
    </Card>
  )
}
