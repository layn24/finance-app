import { z } from 'zod'

/**
 * The only fields Apps Script may send (docs/SEGURIDAD.md §4). Objects are strict: any other
 * key — for example an email body — makes the request invalid.
 */
const base = {
  message_id_hash: z.string().regex(/^[0-9a-f]{64}$/, 'sha-256 hex'),
  sender_domain: z
    .string()
    .max(120)
    .regex(/^[a-z0-9.-]+$/i, 'domain'),
  parser_id: z.string().max(60).nullable(),
}

export const parsedReceipt = z.strictObject({
  ...base,
  amount_minor: z.number().int().positive().max(1_000_000_000_000),
  currency: z.enum(['CRC', 'USD']),
  merchant: z.string().trim().max(120).nullable(),
  occurred_at: z.iso.datetime({ offset: true }),
  card_last4: z
    .string()
    .regex(/^\d{4}$/)
    .nullable(),
  kind: z.enum(['expense', 'income']),
})

/**
 * Card purchase in another currency (EUR, MXN…): the app only keeps CRC/USD and the charged
 * amount depends on the bank's rate, so it goes to "Por revisar" with the original amount as a
 * reference (hundredths of the unit) and the user types what was actually charged.
 */
export const foreignReceipt = z.strictObject({
  ...base,
  original_amount_minor: z.number().int().positive().max(1_000_000_000_000),
  original_currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .refine((c) => c !== 'CRC' && c !== 'USD', 'use parsedReceipt for CRC/USD'),
  merchant: z.string().trim().max(120).nullable(),
  occurred_at: z.iso.datetime({ offset: true }),
  card_last4: z
    .string()
    .regex(/^\d{4}$/)
    .nullable(),
  kind: z.enum(['expense', 'income']),
})

export const unparsedReceipt = z.strictObject({
  ...base,
  unparsed: z.literal(true),
  subject_hint: z.string().trim().max(80).nullable(),
})

export const receipt = z.union([parsedReceipt, foreignReceipt, unparsedReceipt])

export type ParsedReceipt = z.infer<typeof parsedReceipt>
export type ForeignReceipt = z.infer<typeof foreignReceipt>
export type UnparsedReceipt = z.infer<typeof unparsedReceipt>
export type Receipt = z.infer<typeof receipt>

export const isUnparsed = (r: Receipt): r is UnparsedReceipt => 'unparsed' in r
export const isForeign = (r: Receipt): r is ForeignReceipt => 'original_currency' in r
