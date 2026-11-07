import { assertEquals } from '@std/assert'

import { matchRule, normalize, placeReceipt, type MerchantRule } from './rules.ts'
import { hmacHex, timingSafeEqual, verifyRequest } from './signature.ts'

const rule = (pattern: string, over: Partial<MerchantRule> = {}): MerchantRule => ({
  pattern,
  category_id: `cat-${pattern}`,
  account_id: null,
  auto_confirm: false,
  priority: 100,
  ...over,
})

Deno.test('normalize ignores case, accents and repeated spaces', () => {
  assertEquals(normalize('  AUTO  MERCADO Escazú '), 'auto mercado escazu')
})

Deno.test('matchRule: substring match, priority first, then most specific', () => {
  const rules = [rule('uber'), rule('uber eats'), rule('mercado', { priority: 10 })]
  assertEquals(matchRule('UBER *EATS PENDING', rules)?.pattern, 'uber') // "uber eats" not contiguous
  assertEquals(matchRule('Uber Eats Escazú', rules)?.pattern, 'uber eats')
  assertEquals(matchRule('Automercado', rules)?.pattern, 'mercado')
  assertEquals(matchRule('Farmacia', rules), null)
  assertEquals(matchRule(null, rules), null)
})

Deno.test(
  'placeReceipt: card digits beat the rule; currencies must match; archived ignored',
  () => {
    const accounts = [
      { id: 'old', currency: 'CRC' as const, card_last4: '1234', archived: true },
      { id: 'crc', currency: 'CRC' as const, card_last4: '1234', archived: false },
      { id: 'usd-rule', currency: 'USD' as const, card_last4: null, archived: false },
    ]
    const rules = [rule('amazon', { account_id: 'usd-rule', auto_confirm: true })]
    assertEquals(
      placeReceipt({ merchant: 'x', card_last4: '1234', currency: 'CRC' }, rules, accounts),
      {
        account_id: 'crc',
        category_id: null,
        status: 'pending_review',
      },
    )
    // Rule account only if its currency matches the receipt
    assertEquals(
      placeReceipt({ merchant: 'AMAZON.COM', card_last4: null, currency: 'USD' }, rules, accounts)
        .account_id,
      'usd-rule',
    )
    const crcAmazon = placeReceipt(
      { merchant: 'Amazon', card_last4: null, currency: 'CRC' },
      rules,
      accounts,
    )
    assertEquals(crcAmazon.account_id, null)
    // Auto-confirm needs an account, otherwise it stays pending
    assertEquals(crcAmazon.status, 'pending_review')
  },
)

Deno.test('HMAC matches the known RFC 4231 test vector', async () => {
  // RFC 4231 test case 2: key "Jefe", data "what do ya want for nothing?"
  assertEquals(
    await hmacHex('Jefe', 'what do ya want for nothing?'),
    '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
  )
})

Deno.test('timingSafeEqual and verifyRequest', async () => {
  assertEquals(timingSafeEqual('abc', 'abc'), true)
  assertEquals(timingSafeEqual('abc', 'abd'), false)
  assertEquals(timingSafeEqual('abc', 'abcd'), false)
  const sig = await hmacHex('k'.repeat(32), '1794067200.{}')
  assertEquals(await verifyRequest('k'.repeat(32), '1794067200', sig, '{}', 1794067200), null)
  assertEquals(
    await verifyRequest('k'.repeat(32), '1794067200', sig.toUpperCase(), '{}', 1794067200),
    null,
  )
  assertEquals(await verifyRequest('k'.repeat(32), '1794067200', sig, '{}', 1794067501), 'stale')
  assertEquals(await verifyRequest('k'.repeat(32), null, sig, '{}', 1794067200), 'missing')
  assertEquals(await verifyRequest('k'.repeat(32), '1794067200', 'zz', '{}', 1794067200), 'missing')
  assertEquals(
    await verifyRequest('k'.repeat(32), '1794067200', sig, '{ }', 1794067200),
    'bad-signature',
  )
})
