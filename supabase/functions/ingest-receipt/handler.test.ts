import { assertEquals, assertExists } from '@std/assert'

import { createHandler, type IngestStore, type NewTransaction } from './handler.ts'
import { hmacHex } from './signature.ts'

const SECRET = 'k'.repeat(48) // obviously fake test key
const NOW = 1_794_067_200 // 2026-11-07T18:00:00Z
const HASH = 'a'.repeat(64)

/** In-memory store that behaves like the database (unique message hash, counters). */
function memoryStore(
  init: Partial<{
    accounts: Awaited<ReturnType<IngestStore['accounts']>>
    rules: Awaited<ReturnType<IngestStore['rules']>>
  }> = {},
) {
  const txs: (NewTransaction & { id: string })[] = []
  const logs: Parameters<IngestStore['log']>[0][] = []
  let hits = 0
  const store: IngestStore = {
    rateHit: () => Promise.resolve(++hits),
    alreadySeen: (h) =>
      Promise.resolve(
        txs.some((t) => t.message_id_hash === h) ||
          logs.some(
            (l) => l.message_id_hash === h && (l.result === 'created' || l.result === 'unparsed'),
          ),
      ),
    rules: () => Promise.resolve(init.rules ?? []),
    accounts: () => Promise.resolve(init.accounts ?? []),
    insertTransaction: (tx) => {
      if (txs.some((t) => t.message_id_hash === tx.message_id_hash)) {
        return Promise.resolve(null)
      }
      const id = crypto.randomUUID()
      txs.push({ ...tx, id })
      return Promise.resolve(id)
    },
    log: (entry) => {
      logs.push(entry)
      return Promise.resolve()
    },
  }
  return { store, txs, logs, setHits: (n: number) => (hits = n) }
}

const parsedBody = (over: Record<string, unknown> = {}) => ({
  message_id_hash: HASH,
  sender_domain: 'notificaciones.banco.example',
  parser_id: 'banco-compra-v1',
  amount_minor: 1_575_000,
  currency: 'CRC',
  merchant: 'AUTOMERCADO ESCAZU',
  occurred_at: '2026-11-07T15:30:00-06:00',
  card_last4: '1234',
  kind: 'expense',
  ...over,
})

async function signed(body: unknown, opts: { ts?: number; secret?: string; raw?: string } = {}) {
  const raw = opts.raw ?? JSON.stringify(body)
  const ts = String(opts.ts ?? NOW)
  const sig = await hmacHex(opts.secret ?? SECRET, `${ts}.${raw}`)
  return new Request('http://localhost/ingest-receipt', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-timestamp': ts,
      'x-signature': sig,
    },
    body: raw,
  })
}

const handlerFor = (store: IngestStore) => createHandler({ secret: SECRET, store, now: () => NOW })

Deno.test('creates a pending movement from a recognized receipt', async () => {
  const m = memoryStore()
  const res = await handlerFor(m.store)(await signed(parsedBody()))
  assertEquals(res.status, 201)
  assertEquals(await res.json(), { status: 'pending_review' })
  assertEquals(m.txs.length, 1)
  assertEquals(m.txs[0]?.status, 'pending_review')
  assertEquals(m.txs[0]?.amount_minor, 1_575_000)
  assertEquals(m.txs[0]?.occurred_at, '2026-11-07T21:30:00.000Z')
  assertEquals(
    m.logs.map((l) => l.result),
    ['created'],
  )
})

Deno.test('ACCEPTANCE: sending the same email again does not duplicate it', async () => {
  const m = memoryStore()
  const handler = handlerFor(m.store)
  assertEquals((await handler(await signed(parsedBody()))).status, 201)
  const again = await handler(await signed(parsedBody({ amount_minor: 999 })))
  assertEquals(again.status, 409)
  assertEquals(m.txs.length, 1)
  assertEquals(
    m.logs.map((l) => l.result),
    ['created', 'duplicate'],
  )
})

Deno.test('ACCEPTANCE: invalid signature → 401, nothing stored', async () => {
  const m = memoryStore()
  const handler = handlerFor(m.store)
  const wrongKey = await signed(parsedBody(), {
    secret: 'z'.repeat(48),
  })
  assertEquals((await handler(wrongKey)).status, 401)

  // Body tampered with after signing
  const ok = await signed(parsedBody())
  const tampered = new Request(ok.url, {
    method: 'POST',
    headers: ok.headers,
    body: JSON.stringify(parsedBody({ amount_minor: 1 })),
  })
  assertEquals((await handler(tampered)).status, 401)

  const unsigned = new Request(ok.url, {
    method: 'POST',
    body: JSON.stringify(parsedBody()),
  })
  assertEquals((await handler(unsigned)).status, 401)
  assertEquals(m.txs.length + m.logs.length, 0)
})

Deno.test('ACCEPTANCE: old (or future) timestamp → 401', async () => {
  const m = memoryStore()
  const handler = handlerFor(m.store)
  assertEquals((await handler(await signed(parsedBody(), { ts: NOW - 301 }))).status, 401)
  assertEquals((await handler(await signed(parsedBody(), { ts: NOW + 301 }))).status, 401)
  assertEquals((await handler(await signed(parsedBody(), { ts: NOW - 299 }))).status, 201)
})

Deno.test(
  'ACCEPTANCE: unknown email → "Por revisar" with domain + subject hint, never a body',
  async () => {
    const m = memoryStore()
    const handler = handlerFor(m.store)
    const res = await handler(
      await signed({
        message_id_hash: HASH,
        sender_domain: 'tienda.example',
        parser_id: null,
        unparsed: true,
        subject_hint: 'Su compra fue exitosa',
      }),
    )
    assertEquals(res.status, 202)
    assertEquals(m.txs.length, 0)
    assertEquals(m.logs[0]?.result, 'unparsed')
    assertEquals(m.logs[0]?.subject_hint, 'Su compra fue exitosa')

    // A body (or any extra field) is rejected outright
    const withBody = await handler(
      await signed({
        ...parsedBody({ message_id_hash: 'b'.repeat(64) }),
        body: 'Estimado cliente…',
      }),
    )
    assertEquals(withBody.status, 400)
  },
)

Deno.test('foreign currency → "Por revisar" with the original amount, no movement', async () => {
  const m = memoryStore()
  const handler = handlerFor(m.store)
  const foreign = {
    message_id_hash: HASH,
    sender_domain: 'baccredomatic.cr',
    parser_id: 'bac-tarjeta-v1',
    original_amount_minor: 2_500,
    original_currency: 'EUR',
    merchant: 'TIENDA EJEMPLO',
    occurred_at: '2026-11-04T15:53:00-06:00',
    card_last4: '1234',
    kind: 'expense',
  }
  const res = await handler(await signed(foreign))
  assertEquals(res.status, 202)
  assertEquals(m.txs.length, 0)
  assertEquals(m.logs[0], {
    message_id_hash: HASH,
    sender_domain: 'baccredomatic.cr',
    parser_id: 'bac-tarjeta-v1',
    result: 'unparsed',
    original_amount_minor: 2_500,
    original_currency: 'EUR',
    merchant: 'TIENDA EJEMPLO',
    occurred_at: '2026-11-04T21:53:00.000Z',
    card_last4: '1234',
  })
  // Same email again → duplicate
  assertEquals((await handler(await signed(foreign))).status, 409)
  // CRC/USD must use the normal receipt; out-of-range dates are rejected
  const h2 = handlerFor(memoryStore().store)
  assertEquals((await h2(await signed({ ...foreign, original_currency: 'USD' }))).status, 400)
  assertEquals((await h2(await signed({ ...foreign, original_currency: 'eur' }))).status, 400)
  assertEquals(
    (await h2(await signed({ ...foreign, occurred_at: '2020-01-01T00:00:00Z' }))).status,
    400,
  )
})

Deno.test('rejects invalid payloads and oversized requests', async () => {
  const handler = handlerFor(memoryStore().store)
  for (const bad of [
    parsedBody({ amount_minor: 15.5 }), // floats are not money
    parsedBody({ amount_minor: 0 }),
    parsedBody({ currency: 'EUR' }),
    parsedBody({ message_id_hash: 'not-a-hash' }),
    parsedBody({ card_last4: '12345' }),
    parsedBody({ occurred_at: 'ayer' }),
  ]) {
    assertEquals((await handler(await signed(bad))).status, 400, JSON.stringify(bad))
  }
  assertEquals((await handler(await signed(null, { raw: '{not json' }))).status, 400)
  assertEquals(
    (await handler(await signed(parsedBody({ occurred_at: '2020-01-01T00:00:00Z' })))).status,
    400,
  )
  const big = await signed(null, {
    raw: JSON.stringify({ pad: 'x'.repeat(5000) }),
  })
  assertEquals((await handler(big)).status, 413)
  assertEquals((await handler(new Request('http://localhost', { method: 'GET' }))).status, 405)
})

Deno.test('rate limit: more than 60 requests in the window → 429', async () => {
  const m = memoryStore()
  m.setHits(60)
  assertEquals((await handlerFor(m.store)(await signed(parsedBody()))).status, 429)
  assertEquals(m.txs.length, 0)
})

Deno.test('merchant rule + card digits place the movement and can auto-confirm', async () => {
  const m = memoryStore({
    accounts: [
      { id: 'acc-crc', currency: 'CRC', card_last4: '1234', archived: false },
      { id: 'acc-usd', currency: 'USD', card_last4: '1234', archived: false },
    ],
    rules: [
      {
        pattern: 'automercado',
        category_id: 'cat-super',
        account_id: null,
        auto_confirm: true,
        priority: 100,
      },
    ],
  })
  const res = await handlerFor(m.store)(await signed(parsedBody()))
  assertEquals(res.status, 201)
  assertEquals(await res.json(), { status: 'confirmed' })
  assertExists(m.txs[0])
  assertEquals(m.txs[0]?.account_id, 'acc-crc') // same digits, matching currency
  assertEquals(m.txs[0]?.category_id, 'cat-super')
})

Deno.test('store failures are logged as errors without leaking details', async () => {
  const m = memoryStore()
  m.store.insertTransaction = () => Promise.reject(new Error('connection reset'))
  const res = await handlerFor(m.store)(await signed(parsedBody()))
  assertEquals(res.status, 500)
  assertEquals(await res.json(), { error: 'internal' })
  assertEquals(m.logs.at(-1)?.result, 'error')
})
