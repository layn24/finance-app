/** Merchant rules: "if the merchant contains X → category Y, account Z (optionally auto-confirm)". */

export interface MerchantRule {
  pattern: string
  category_id: string | null
  account_id: string | null
  auto_confirm: boolean
  priority: number
}

export interface AccountRef {
  id: string
  currency: 'CRC' | 'USD'
  card_last4: string | null
  archived: boolean
}

/** Lowercase without accents or repeated spaces: "AUTO  MERCADO Escazú" → "auto mercado escazu". */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Best rule for a merchant: lowest priority number first; on a tie, the longest (most
 * specific) pattern. Matching is a case/accent-insensitive substring.
 */
export function matchRule(merchant: string | null, rules: MerchantRule[]): MerchantRule | null {
  if (!merchant) return null
  const m = normalize(merchant)
  const hits = rules.filter((r) => m.includes(normalize(r.pattern)))
  hits.sort((a, b) => a.priority - b.priority || b.pattern.length - a.pattern.length)
  return hits[0] ?? null
}

export interface Placement {
  account_id: string | null
  category_id: string | null
  status: 'confirmed' | 'pending_review'
}

/**
 * Where an imported movement goes. The card's last 4 digits pick the account (same currency,
 * not archived); otherwise the rule's account if it has the same currency. Auto-confirm only
 * applies when an account was found — a movement without account would not count anywhere.
 */
export function placeReceipt(
  receipt: { merchant: string | null; card_last4: string | null; currency: 'CRC' | 'USD' },
  rules: MerchantRule[],
  accounts: AccountRef[],
): Placement {
  const rule = matchRule(receipt.merchant, rules)
  const usable = accounts.filter((a) => !a.archived && a.currency === receipt.currency)
  const byCard = receipt.card_last4
    ? usable.find((a) => a.card_last4 === receipt.card_last4)
    : undefined
  const byRule = rule?.account_id ? usable.find((a) => a.id === rule.account_id) : undefined
  const account_id = byCard?.id ?? byRule?.id ?? null
  return {
    account_id,
    category_id: rule?.category_id ?? null,
    status: rule?.auto_confirm && account_id ? 'confirmed' : 'pending_review',
  }
}
