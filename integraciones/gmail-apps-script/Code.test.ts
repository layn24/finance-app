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
