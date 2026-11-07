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

export const unparsedReceipt = z.strictObject({
  ...base,
  unparsed: z.literal(true),
  subject_hint: z.string().trim().max(80).nullable(),
})

export const receipt = z.union([parsedReceipt, unparsedReceipt])

export type ParsedReceipt = z.infer<typeof parsedReceipt>
export type UnparsedReceipt = z.infer<typeof unparsedReceipt>
export type Receipt = z.infer<typeof receipt>

export const isUnparsed = (r: Receipt): r is UnparsedReceipt => 'unparsed' in r
