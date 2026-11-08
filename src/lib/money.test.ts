import { formatMoney, formatMoneyHeadline, minorToInput, parseMoneyInput } from './money'

const norm = (s: string) => s.replace(/\s/g, ' ')

describe('formatMoney', () => {
  it('formats CRC minor units', () => {
    expect(norm(formatMoney(123456, 'CRC'))).toBe('₡1 234,56')
  })
  it('formats USD minor units', () => {
    expect(norm(formatMoney(1999, 'USD'))).toMatch(/1,99|19,99/)
    expect(norm(formatMoney(1999, 'USD'))).toContain('19,99')
  })
  it('rejects non-integers', () => {
    expect(() => formatMoney(1.5, 'CRC')).toThrow(RangeError)
  })
  it('drops ",00" for whole colones but keeps real céntimos', () => {
    expect(norm(formatMoney(1_100_000, 'CRC'))).toBe('₡11 000')
    expect(norm(formatMoney(1_100_050, 'CRC'))).toBe('₡11 000,50')
    expect(norm(formatMoney(0, 'CRC'))).toBe('₡0')
  })
  it('keeps cents for USD even when zero', () => {
    expect(norm(formatMoney(15_000, 'USD'))).toContain('150,00')
  })
  it('uses the minus sign (U+2212) for negatives', () => {
    expect(norm(formatMoney(-12_984_000, 'CRC'))).toBe('−₡129 840')
    expect(norm(formatMoney(-4_299, 'USD'))).toMatch(/^−/)
  })
})

describe('parseMoneyInput', () => {
  it.each([
    ['1000', 100000],
    ['1 000', 100000],
    ['1.234,56', 123456],
    ['1234,5', 123450],
    ['0,1', 10],
    ['₡ 2.500', 250000],
    ['-15', -1500],
    ['1,234', 123400], // 3 digits after the last separator → thousands
  ])('%s → %i', (input, expected) => {
    expect(parseMoneyInput(input, 'CRC')).toBe(expected)
  })

  it('avoids float rounding errors', () => {
    expect(parseMoneyInput('0,29', 'USD')).toBe(29)
    expect(parseMoneyInput('1.005,10', 'USD')).toBe(100510)
  })

  it.each(['', 'abc', '1..2', '1,2,3', '12,3456', '1,5.000'])('rejects %s', (input) => {
    expect(parseMoneyInput(input, 'CRC')).toBeNull()
  })
})

describe('minorToInput', () => {
  it('round-trips with parseMoneyInput', () => {
    for (const v of [0, 1, 99, 100, 150000, 123456789, -2500050]) {
      expect(parseMoneyInput(minorToInput(v, 'CRC'), 'CRC')).toBe(v)
    }
  })

  it('omits zero decimals', () => {
    expect(minorToInput(1500000, 'CRC')).toBe('15000')
    expect(minorToInput(1050, 'USD')).toBe('10,50')
    expect(minorToInput(5, 'USD')).toBe('0,05')
  })
})

describe('formatMoneyHeadline', () => {
  it('drops céntimos for CRC, truncating toward zero', () => {
    expect(norm(formatMoneyHeadline(28_073_099, 'CRC'))).toBe('₡280 730')
    expect(norm(formatMoneyHeadline(-650_050, 'CRC'))).toBe('−₡6 500')
  })
  it('keeps cents for USD', () => {
    expect(norm(formatMoneyHeadline(4_299, 'USD'))).toContain('42,99')
  })
})
