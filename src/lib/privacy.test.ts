import { formatForeign, formatMoney, formatMoneyHeadline } from './money'
import {
  amountsHidden,
  concealAmounts,
  resetPrivacyForTests,
  REVEAL_MS,
  revealAmounts,
  setHideAmounts,
} from './privacy'

afterEach(() => {
  resetPrivacyForTests()
  localStorage.clear()
  vi.useRealTimers()
})

test('amounts show normally while the mode is off; a reveal does nothing', () => {
  revealAmounts()
  expect(amountsHidden()).toBe(false)
  expect(formatMoney(150000, 'CRC')).toMatch(/1\s?500/)
})

test('every formatter masks in private mode, without sign or length', () => {
  setHideAmounts(true)
  expect(localStorage.getItem('privacy.hideAmounts')).toBe('1')
  expect(formatMoney(-150000, 'CRC')).toBe('₡\u00a0••••')
  expect(formatMoney(999, 'USD')).toBe('$\u00a0••••')
  expect(formatMoneyHeadline(123456789, 'CRC')).toBe('₡\u00a0••••')
  expect(formatForeign(2550, 'EUR')).toBe('EUR\u00a0••••')
})

test('a reveal lasts REVEAL_MS, and ends early by tap or when the app goes to background', () => {
  vi.useFakeTimers()
  setHideAmounts(true)

  revealAmounts()
  expect(amountsHidden()).toBe(false)
  vi.advanceTimersByTime(REVEAL_MS)
  expect(amountsHidden()).toBe(true)

  revealAmounts()
  concealAmounts()
  expect(amountsHidden()).toBe(true)

  revealAmounts()
  Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
  expect(amountsHidden()).toBe(true)
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
})

test('turning the mode off shows amounts and forgets the preference', () => {
  setHideAmounts(true)
  setHideAmounts(false)
  expect(amountsHidden()).toBe(false)
  expect(localStorage.getItem('privacy.hideAmounts')).toBeNull()
})
