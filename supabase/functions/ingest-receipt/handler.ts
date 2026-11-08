import { type AccountRef, type MerchantRule, placeReceipt } from './rules.ts'
import { isForeign, isUnparsed, receipt } from './schema.ts'
import { verifyRequest } from './signature.ts'

export const MAX_BODY_BYTES = 4096
export const RATE_LIMIT_PER_WINDOW = 60

export type IngestResult = 'created' | 'duplicate' | 'unparsed' | 'rejected' | 'error'

export interface NewTransaction {
  kind: 'expense' | 'income'
  account_id: string | null
  category_id: string | null
  amount_minor: number
  currency: 'CRC' | 'USD'
  occurred_at: string
  merchant: string | null
  status: 'confirmed' | 'pending_review'
  message_id_hash: string
}

/** Everything the handler needs from the database, for the configured owner only. */
export interface IngestStore {
  /** Requests in the current 10-minute window, including this one. */
  rateHit(): Promise<number>
  /** True if this email was already imported (as a movement or as an unparsed entry). */
  alreadySeen(messageIdHash: string): Promise<boolean>
  rules(): Promise<MerchantRule[]>
  accounts(): Promise<AccountRef[]>
  /** Returns the new id, or null if the email was imported concurrently (unique violation). */
  insertTransaction(tx: NewTransaction): Promise<string | null>
  log(entry: {
    message_id_hash: string
    sender_domain: string | null
    parser_id: string | null
    result: IngestResult
    transaction_id?: string | null
    subject_hint?: string | null
    error?: string | null
    original_amount_minor?: number | null
    original_currency?: string | null
    merchant?: string | null
    occurred_at?: string | null
    card_last4?: string | null
  }): Promise<void>
}

export interface HandlerDeps {
  secret: string
  store: IngestStore
  /** Seconds since the epoch. */
  now?: () => number
}

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    },
  })

const encoder = new TextEncoder()
const DAY = 86_400

export function createHandler({
  secret,
  store,
  now = () => Math.floor(Date.now() / 1000),
}: HandlerDeps) {
  return async (req: Request): Promise<Response> => {
    if (req.method !== 'POST') {
      return json(405, { error: 'method_not_allowed' })
    }

    const declared = Number(req.headers.get('content-length') ?? '0')
    if (declared > MAX_BODY_BYTES) return json(413, { error: 'too_large' })
    const raw = await req.text()
    if (encoder.encode(raw).length > MAX_BODY_BYTES) {
      return json(413, { error: 'too_large' })
    }

    // 1. Authenticate before touching the database or parsing anything.
    const nowS = now()
    const failure = await verifyRequest(
      secret,
      req.headers.get('x-timestamp'),
      req.headers.get('x-signature'),
      raw,
      nowS,
    )
    if (failure) return json(401, { error: 'unauthorized' })

    // 2. Rate limit (authentic requests only, so strangers can't exhaust it).
    if ((await store.rateHit()) > RATE_LIMIT_PER_WINDOW) {
      return json(429, { error: 'rate_limited' })
    }

    // 3. Validate the payload: only extracted fields, never the email body.
    let data: unknown
    try {
      data = JSON.parse(raw)
    } catch {
      return json(400, { error: 'invalid_json' })
    }
    const parsed = receipt.safeParse(data)
    if (!parsed.success) return json(400, { error: 'invalid_payload' })
    const r = parsed.data

    try {
      // 4. Idempotency: the same email never creates two items.
      if (await store.alreadySeen(r.message_id_hash)) {
        await store.log({
          message_id_hash: r.message_id_hash,
          sender_domain: r.sender_domain,
          parser_id: r.parser_id,
          result: 'duplicate',
        })
        return json(409, { status: 'duplicate' })
      }

      // 5a. Unrecognized email: listed in "Por revisar" with domain + subject hint only.
      if (isUnparsed(r)) {
        await store.log({
          message_id_hash: r.message_id_hash,
          sender_domain: r.sender_domain,
          parser_id: r.parser_id,
          result: 'unparsed',
          subject_hint: r.subject_hint,
        })
        return json(202, { status: 'unparsed' })
      }

      // Dates far in the past or future are almost certainly a parser bug.
      const at = Date.parse(r.occurred_at) / 1000
      if (at > nowS + DAY || at < nowS - 400 * DAY) {
        await store.log({
          message_id_hash: r.message_id_hash,
          sender_domain: r.sender_domain,
          parser_id: r.parser_id,
          result: 'rejected',
          error: 'occurred_at out of range',
        })
        return json(400, { error: 'invalid_date' })
      }

      // 5b. Foreign currency: listed in "Por revisar" with the original amount as a reference;
      // the user types the amount actually charged (no guessed exchange rate).
      if (isForeign(r)) {
        await store.log({
          message_id_hash: r.message_id_hash,
          sender_domain: r.sender_domain,
          parser_id: r.parser_id,
          result: 'unparsed',
          original_amount_minor: r.original_amount_minor,
          original_currency: r.original_currency,
          merchant: r.merchant || null,
          occurred_at: new Date(r.occurred_at).toISOString(),
          card_last4: r.card_last4,
        })
        return json(202, { status: 'foreign_currency' })
      }

      // 5c. Recognized: apply merchant rules / card digits, create the movement.
      const [rules, accounts] = await Promise.all([store.rules(), store.accounts()])
      const place = placeReceipt(r, rules, accounts)
      const id = await store.insertTransaction({
        kind: r.kind,
        account_id: place.account_id,
        category_id: place.category_id,
        amount_minor: r.amount_minor,
        currency: r.currency,
        occurred_at: new Date(r.occurred_at).toISOString(),
        merchant: r.merchant || null,
        status: place.status,
        message_id_hash: r.message_id_hash,
      })
      if (id === null) {
        await store.log({
          message_id_hash: r.message_id_hash,
          sender_domain: r.sender_domain,
          parser_id: r.parser_id,
          result: 'duplicate',
        })
        return json(409, { status: 'duplicate' })
      }
      await store.log({
        message_id_hash: r.message_id_hash,
        sender_domain: r.sender_domain,
        parser_id: r.parser_id,
        result: 'created',
        transaction_id: id,
      })
      return json(201, { status: place.status })
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      await store
        .log({
          message_id_hash: r.message_id_hash,
          sender_domain: r.sender_domain,
          parser_id: r.parser_id,
          result: 'error',
          error: message.slice(0, 300),
        })
        .catch(() => {})
      return json(500, { error: 'internal' })
    }
  }
}
