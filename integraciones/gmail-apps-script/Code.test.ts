// @vitest-environment node
import { createHash, createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'

/**
 * Loads Code.gs as Apps Script would (plain script), with a minimal `Utilities` shim backed by
 * Node's crypto. Example emails here are SYNTHETIC / anonymized — never paste real ones.
 */
const source = readFileSync(resolve(process.cwd(), 'integraciones/gmail-apps-script/Code.gs'), 'utf8')
const toBytes = (buf: Buffer) => Array.from(buf, (b) => (b > 127 ? b - 256 : b)) // Apps Script returns signed bytes
const sandbox = {
  module: { exports: {} as Record<string, unknown> },
  console,
  Utilities: {
    DigestAlgorithm: { SHA_256: 'sha256' },
    Charset: { UTF_8: 'utf8' },
    computeDigest: (_alg: string, s: string) => toBytes(createHash('sha256').update(s).digest()),
    computeHmacSha256Signature: (s: string, key: string) =>
      toBytes(createHmac('sha256', key).update(s).digest()),
  },
}
runInNewContext(source, sandbox)

interface Fields {
  amount_minor: number
  currency: string
  merchant: string | null
  occurred_at: string
  card_last4: string | null
  kind: string
}
const gs = sandbox.module.exports as {
  toMinor: (s: string) => number | null
  extractAmount: (t: string) => { amount_minor: number; currency: string } | null
  extractCardLast4: (t: string) => string | null
  extractMerchant: (t: string) => string | null
  detectKind: (t: string) => string
  extractForeignAmount: (t: string) => { original_amount_minor: number; original_currency: string } | null
  hmacHex: (k: string, s: string) => string
  buildPayload: (msg: unknown) => Record<string, unknown>
  PARSERS: { id: string; parse: (text: string, date: Date) => Fields | null }[]
}

describe('toMinor (same rule as the app, no floats)', () => {
  it.each([
    ['15 750,00', 1575000],
    ['15.750,00', 1575000],
    ['15,750.00', 1575000],
    ['15.750', 1575000], // group of 3 = thousands
    ['19.99', 1999],
    ['1.5', 150],
    ['1 234 567,89', 123456789],
    ['0,01', 1],
  ])('%s → %i', (raw, expected) => {
    expect(gs.toMinor(raw)).toBe(expected)
  })

  it('rejects zero and garbage', () => {
    expect(gs.toMinor('0,00')).toBeNull()
    expect(gs.toMinor('abc')).toBeNull()
  })
})

describe('extractors', () => {
  it('finds amount and currency', () => {
    expect(gs.extractAmount('Compra aprobada por ₡15 750,00 en el comercio')).toEqual({
      amount_minor: 1575000,
      currency: 'CRC',
    })
    expect(gs.extractAmount('Monto: CRC 2.500')).toEqual({ amount_minor: 250000, currency: 'CRC' })
    expect(gs.extractAmount('Total charged: USD 19.99')).toEqual({ amount_minor: 1999, currency: 'USD' })
    expect(gs.extractAmount('Amount $1,234.56')).toEqual({ amount_minor: 123456, currency: 'USD' })
    expect(gs.extractAmount('Sin montos aquí')).toBeNull()
  })

  it('finds the card last 4 digits in common formats', () => {
    expect(gs.extractCardLast4('tarjeta terminada en 1234')).toBe('1234')
    expect(gs.extractCardLast4('Tarjeta ****5678 aprobada')).toBe('5678')
    expect(gs.extractCardLast4('VISA XXXX-9012')).toBe('9012')
    expect(gs.extractCardLast4('teléfono 8888-1234')).toBeNull()
  })

  it('finds the merchant on a labeled line', () => {
    expect(gs.extractMerchant('Fecha: 07/11\nComercio: AUTOMERCADO  ESCAZU\nMonto: …')).toBe(
      'AUTOMERCADO ESCAZU',
    )
    expect(gs.extractMerchant('Gracias por su compra')).toBeNull()
  })

  it('tells income from expenses', () => {
    expect(gs.detectKind('Se realizó un depósito a su cuenta')).toBe('income')
    expect(gs.detectKind('Transferencia recibida SINPE Móvil')).toBe('income')
    expect(gs.detectKind('Compra aprobada')).toBe('expense')
  })
})

describe('buildPayload', () => {
  const date = new Date('2026-11-07T15:30:00-06:00')
  const msg = (body: string, subject = 'Notificación de transacción') => ({
    getFrom: () => 'Banco Ejemplo <notificaciones@Banco.Example.com>',
    getHeader: (h: string) => (h === 'Message-ID' ? '<abc123@mail.banco.example.com>' : ''),
    getId: () => 'gmail-id',
    getPlainBody: () => body,
    getSubject: () => subject,
    getDate: () => date,
  })
  const BODY =
    'Estimado cliente Juan Pérez, su cuenta 100-01-000-123456 registró:\n' +
    'Comercio: AUTOMERCADO ESCAZU\nMonto: ₡15 750,00\nTarjeta terminada en 1234'

  it('sends only extracted fields and a hashed Message-ID', () => {
    const p = gs.buildPayload(msg(BODY))
    expect(p).toEqual({
      message_id_hash: createHash('sha256').update('<abc123@mail.banco.example.com>').digest('hex'),
      sender_domain: 'banco.example.com',
      parser_id: 'generic-amount-v1',
      amount_minor: 1575000,
      currency: 'CRC',
      merchant: 'AUTOMERCADO ESCAZU',
      occurred_at: '2026-11-07T21:30:00.000Z',
      card_last4: '1234',
      kind: 'expense',
    })
  })

  it('never leaks the body: no name, account number or raw text in the payload', () => {
    const serialized = JSON.stringify(gs.buildPayload(msg(BODY)))
    for (const secret of ['Juan', 'Pérez', '100-01-000-123456', 'Estimado', 'abc123']) {
      expect(serialized).not.toContain(secret)
    }
  })

  it('unrecognized email → only domain + subject hint (≤ 80 chars)', () => {
    const p = gs.buildPayload(msg('Gracias por preferirnos, adjuntamos su factura.', 'x'.repeat(120)))
    expect(Object.keys(p).sort()).toEqual([
      'message_id_hash',
      'parser_id',
      'sender_domain',
      'subject_hint',
      'unparsed',
    ])
    expect(p.unparsed).toBe(true)
    expect(p.parser_id).toBeNull()
    expect(String(p.subject_hint)).toHaveLength(80)
  })

  it('signs with standard HMAC-SHA256 (same as the Edge Function)', () => {
    // RFC 4231 test case 2
    expect(gs.hmacHex('Jefe', 'what do ya want for nothing?')).toBe(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    )
  })
})

describe('BAC Credomatic parsers (synthetic samples, same format as the real emails)', () => {
  const emailDate = new Date('2026-11-07T08:00:00-06:00')
  const bac = (body: string) => ({
    getFrom: () => 'BAC Credomatic <notificacion@notificacionesbaccredomatic.cr>',
    getHeader: () => '<id-ejemplo@baccredomatic.cr>',
    getId: () => 'gmail-id',
    getPlainBody: () => body,
    getSubject: () => 'Notificación de Transferencia',
    getDate: () => emailDate,
  })
  const pick = (p: Record<string, unknown>) => ({
    parser_id: p.parser_id,
    amount_minor: p.amount_minor,
    currency: p.currency,
    merchant: p.merchant,
    occurred_at: p.occurred_at,
    card_last4: p.card_last4,
    kind: p.kind,
  })

  const SINPE_USD = `Hola NOMBRE APELLIDO APELLIDO :

BAC le comunica que la transferencia SINPE en tiempo real con el número de referencia 2026010100000000000000001, se acreditó en la cuenta IBAN CR0001XXXXXXXXXXXX1111 por un monto de 12.50 Dolares, por concepto de Cumple _______.Día y hora 06/11/2026 12:50:06 p.m.

Muchas gracias.`

  const SINPE_CRC = `Hola Estimado Cliente NOMBRE APELLIDO APELLIDO :

BAC Credomatic le comunica que recibió una transferencia SINPE con el número de referencia 2026010100000000000000002 a su cuenta IBAN CR0001XXXXXXXXXXXX2222 por un monto de 12,345.00 Colones por concepto 000123456789012, la cual se aplicó correctamente el día 5/11/2026 a las 3:08 PM.

Muchas gracias.`

  const SERVICE = `Comprobante
de Pago de Servicios

Estimado(a) Cliente:

Se ha realizado un pago de servicio de Liberty Móvil (Movistar) desde Banca Móvil .

A continuación le adjuntamos el comprobante de pago:

Alias:    Telefono Ejemplo
Descripción:    80000000_
Número Movistar:    80000000
Fecha de Pago:    2026-11-06 20:32:30.012
Número de Autorización:    000000001
Forma de Pago:    ******************2222
Monto:    3,210.55 CRC
Periodo:    202610
Monto:    3210.55
Nombre:    NOMBRE APELLIDO APELLIDO
Por favor verifique su transacción en el histórico transaccional de nuestra Banca en Línea.`

  const CARD = (amount: string, type = 'COMPRA') => `Hola NOMBRE APELLIDO APELLIDO
A continuación le detallamos la transacción realizada:
Comercio:    PAYPAL *TIENDAEJEMPLO
Ciudad y país:    Redmond, Pais no Definido
Fecha:    Nov 4, 2026, 15:53
MASTER:    ************3333
Autorización:    000001
Referencia:    000000000001
Tipo de Transacción:    ${type}
Monto:    ${amount}`

  it('SINPE received in dollars: amount, concept, local time and IBAN last 4', () => {
    expect(pick(gs.buildPayload(bac(SINPE_USD)))).toEqual({
      parser_id: 'bac-sinpe-recibir-v1',
      amount_minor: 1250,
      currency: 'USD',
      merchant: 'SINPE · Cumple',
      occurred_at: '2026-11-06T18:50:06.000Z',
      card_last4: '1111',
      kind: 'income',
    })
  })

  it('SINPE received in colones: numeric concept is ignored, PM time', () => {
    expect(pick(gs.buildPayload(bac(SINPE_CRC)))).toEqual({
      parser_id: 'bac-sinpe-recibir-v1',
      amount_minor: 1234500,
      currency: 'CRC',
      merchant: 'SINPE recibido',
      occurred_at: '2026-11-05T21:08:00.000Z',
      card_last4: '2222',
      kind: 'income',
    })
  })

  it('service payment: provider as merchant, trailing currency, payment account', () => {
    expect(pick(gs.buildPayload(bac(SERVICE)))).toEqual({
      parser_id: 'bac-pago-servicio-v1',
      amount_minor: 321055,
      currency: 'CRC',
      merchant: 'Liberty Móvil (Movistar)',
      occurred_at: '2026-11-07T02:32:30.000Z',
      card_last4: '2222',
      kind: 'expense',
    })
  })

  it('card purchase: picks the non-zero currency of "CRC … // USD …"', () => {
    expect(pick(gs.buildPayload(bac(CARD('CRC .00 // USD 16.94'))))).toEqual({
      parser_id: 'bac-tarjeta-v1',
      amount_minor: 1694,
      currency: 'USD',
      merchant: 'PAYPAL *TIENDAEJEMPLO',
      occurred_at: '2026-11-04T21:53:00.000Z',
      card_last4: '3333',
      kind: 'expense',
    })
    expect(pick(gs.buildPayload(bac(CARD('CRC 8,500.00 // USD .00'))))).toMatchObject({
      amount_minor: 850000,
      currency: 'CRC',
    })
    expect(gs.buildPayload(bac(CARD('CRC .00 // USD 5.00', 'DEVOLUCION'))).kind).toBe('income')
  })

  const SENT = (amount: string, currency: string, type = 'Débito') => `Hola NOMBRE APELLIDO APELLIDO ,


Ha hecho una transferencia por    ${currency} ${amount}
Estimado(a) cliente NOMBRE APELLIDO APELLIDO

BAC le informa que se ha realizado una transferencia de su cuenta en ${currency}, número CR****************5555, por un monto de ${amount} ${currency}.

Enviada por

NOMBRE APELLIDO APELLIDO

Cuenta origen

CR****************5555

Tipo de movimiento

${type}

Monto

${amount} ${currency}.

Fecha

6/11/2026 a las 19:6:50

Número de referencia

000000001`

  it('transfer sent (USD and CRC): expense, minutes without leading zero, origin account', () => {
    expect(pick(gs.buildPayload(bac(SENT('15.00', 'USD'))))).toEqual({
      parser_id: 'bac-transferencia-enviada-v1',
      amount_minor: 1500,
      currency: 'USD',
      merchant: 'Transferencia enviada',
      occurred_at: '2026-11-07T01:06:50.000Z',
      card_last4: '5555',
      kind: 'expense',
    })
    expect(pick(gs.buildPayload(bac(SENT('12,345.00', 'CRC'))))).toMatchObject({
      amount_minor: 1234500,
      currency: 'CRC',
      kind: 'expense',
    })
    expect(gs.buildPayload(bac(SENT('15.00', 'USD', 'Crédito')))).toMatchObject({
      kind: 'income',
      merchant: 'Transferencia recibida',
    })
    const s = JSON.stringify(gs.buildPayload(bac(SENT('15.00', 'USD'))))
    for (const leak of ['NOMBRE', 'CR****', '000000001']) expect(s).not.toContain(leak)
  })

  it('card purchase in another currency → original amount as reference, no CRC/USD amount', () => {
    for (const line of ['CRC .00 // USD .00 // EUR 25.00', 'EUR 25.00', '25,00 EUR']) {
      const p = gs.buildPayload(bac(CARD(line)))
      expect(pick(p)).toMatchObject({ parser_id: 'bac-tarjeta-v1', merchant: 'PAYPAL *TIENDAEJEMPLO' })
      expect(p).toMatchObject({
        original_amount_minor: 2500,
        original_currency: 'EUR',
        card_last4: '3333',
        occurred_at: '2026-11-04T21:53:00.000Z',
        kind: 'expense',
      })
      expect(p).not.toHaveProperty('amount_minor')
      expect(p).not.toHaveProperty('currency')
    }
    // A CRC/USD amount always wins over a foreign one
    expect(gs.buildPayload(bac(CARD('CRC .00 // USD 27.10 // EUR 25.00')))).toMatchObject({
      amount_minor: 2710,
      currency: 'USD',
    })
  })

  it('finds foreign amounts in common formats', () => {
    expect(gs.extractForeignAmount('Monto: MXN 1,250.50')).toEqual({
      original_amount_minor: 125050,
      original_currency: 'MXN',
    })
    expect(gs.extractForeignAmount('Monto original: €19,99')).toEqual({
      original_amount_minor: 1999,
      original_currency: 'EUR',
    })
    expect(gs.extractForeignAmount('Monto: CRC 1,000.00')).toBeNull()
    expect(gs.extractForeignAmount('Referencia: ABC 123456')).toBeNull()
  })

  it('never sends names, references, phone numbers or the IBAN', () => {
    for (const body of [SINPE_USD, SINPE_CRC, SERVICE, CARD('CRC .00 // USD 16.94')]) {
      const s = JSON.stringify(gs.buildPayload(bac(body)))
      for (const leak of ['NOMBRE', 'APELLIDO', '2026010100000', 'CR0001', '80000000', 'Ejemplo', '000000000001']) {
        expect(s).not.toContain(leak)
      }
    }
  })

  it('an unknown BAC email still falls back to "Por revisar"', () => {
    const p = gs.buildPayload(bac('Le informamos sobre cambios en nuestros términos.'))
    expect(p).toMatchObject({ unparsed: true, sender_domain: 'notificacionesbaccredomatic.cr' })
  })
})

describe('run: processing is tracked per message, not per conversation', () => {
  const DAY = 86_400_000
  const globals = sandbox as unknown as Record<string, unknown> & { run: () => void }

  interface Mail {
    id: string
    amount: string
    ageDays?: number
  }

  /** In-memory Gmail + properties + an ingest endpoint that is idempotent like the real one. */
  function setup(mails: Mail[], { labels = [] as string[], alreadyImported = [] as string[] } = {}) {
    const threadLabels = new Set(['finanzas/comprobantes', ...labels])
    const hash = (id: string) => createHash('sha256').update(`<${id}@banco.example.com>`).digest('hex')
    const date = (m: Mail) => new Date(Date.now() - (m.ageDays ?? 0) * DAY)
    const label = (name: string) => ({ getName: () => name, getThreads: () => [thread] })
    const thread = {
      getLabels: () => [...threadLabels].map(label),
      addLabel: (l: { getName: () => string }) => threadLabels.add(l.getName()),
      getLastMessageDate: () => new Date(Math.max(...mails.map((m) => date(m).getTime()))),
      getMessages: () =>
        mails.map((m) => ({
          getId: () => m.id,
          getHeader: () => `<${m.id}@banco.example.com>`,
          getFrom: () => 'Banco Ejemplo <avisos@banco.example.com>',
          getSubject: () => 'Notificación de transacción',
          getPlainBody: () => `Comercio: TIENDA EJEMPLO\nMonto: ₡${m.amount}`,
          getDate: () => date(m),
        })),
    }
    const scriptProps: Record<string, string> = {
      INGEST_URL: 'https://example.com/ingest',
      INGEST_SECRET: 'test-secret',
      DRY_RUN: 'false',
    }
    const userProps = new Map<string, string>()
    const server = {
      known: new Set(alreadyImported.map(hash)),
      created: [] as number[],
      codes: [] as number[],
      failAmount: null as number | null,
    }

    globals.console = { log: () => {}, error: () => {} }
    globals.GmailApp = { getUserLabelByName: label, getUserLabels: () => [], createLabel: label }
    globals.PropertiesService = {
      getScriptProperties: () => ({ getProperty: (k: string) => scriptProps[k] ?? null }),
      getUserProperties: () => ({
        getProperties: () => Object.fromEntries(userProps),
        setProperty: (k: string, v: string) => userProps.set(k, v),
        deleteProperty: (k: string) => userProps.delete(k),
      }),
    }
    globals.UrlFetchApp = {
      fetch: (_url: string, req: { payload: string }) => {
        const p = JSON.parse(req.payload) as { message_id_hash: string; amount_minor: number }
        let code = 201
        if (p.amount_minor === server.failAmount) code = 500
        else if (server.known.has(p.message_id_hash)) code = 409
        else {
          server.known.add(p.message_id_hash)
          server.created.push(p.amount_minor)
        }
        server.codes.push(code)
        return { getResponseCode: () => code }
      },
    }
    return { mails, server, scriptProps, userProps, threadLabels }
  }

  afterEach(() => {
    globals.console = console
  })

  it('imports two receipts of one conversation once each, the second arriving later', () => {
    const { mails, server, threadLabels } = setup([{ id: 'a', amount: '1 000,00' }])
    globals.run()
    expect(server.created).toEqual([100000])
    expect(threadLabels).toContain('finanzas/procesado')

    mails.push({ id: 'b', amount: '2 000,00' })
    globals.run()
    globals.run()
    expect(server.created).toEqual([100000, 200000])
    expect(server.codes).toEqual([201, 201]) // nothing is even re-sent
  })

  it('imports two receipts that arrive together', () => {
    const { server } = setup([
      { id: 'a', amount: '1 000,00' },
      { id: 'b', amount: '2 000,00' },
    ])
    globals.run()
    globals.run()
    expect(server.created).toEqual([100000, 200000])
  })

  it('conversation processed before this fix: recovers the skipped receipt, no duplicates', () => {
    const { server } = setup(
      [
        { id: 'old', amount: '1 000,00', ageDays: 5 },
        { id: 'skipped', amount: '2 000,00', ageDays: 2 },
      ],
      { labels: ['finanzas/procesado'], alreadyImported: ['old'] },
    )
    globals.run()
    globals.run()
    expect(server.created).toEqual([200000])
    expect(server.codes).toEqual([409, 201])
  })

  it('retries only the message that failed', () => {
    const { server, threadLabels } = setup([
      { id: 'a', amount: '1 000,00' },
      { id: 'b', amount: '2 000,00' },
    ])
    server.failAmount = 200000
    globals.run()
    expect(server.created).toEqual([100000])
    expect(threadLabels).toContain('finanzas/error')

    server.failAmount = null
    globals.run()
    expect(server.created).toEqual([100000, 200000])
    expect(server.codes).toEqual([201, 500, 201])
  })

  it('ignores messages past the age limit in an active conversation and forgets their record', () => {
    const { server, userProps } = setup([
      { id: 'ancient', amount: '1 000,00', ageDays: 120 },
      { id: 'new', amount: '2 000,00' },
    ])
    userProps.set('sent_ancient', String(Date.now() - 120 * DAY))
    globals.run()
    expect(server.created).toEqual([200000])
    expect([...userProps.keys()]).toEqual(['sent_new'])
  })

  it('DRY_RUN sends nothing and marks nothing as sent', () => {
    const { server, scriptProps, userProps } = setup([{ id: 'a', amount: '1 000,00' }])
    scriptProps.DRY_RUN = 'true'
    globals.run()
    expect(server.codes).toEqual([])
    expect(userProps.size).toBe(0)

    scriptProps.DRY_RUN = 'false'
    globals.run()
    expect(server.created).toEqual([100000])
  })
})
