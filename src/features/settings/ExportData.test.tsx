import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { downloadText } from '@/lib/download'
import { PAGE_SIZE } from '@/lib/fetchAll'
import { fakeTables, supabaseMock } from '@/test/supabaseMock'
import { ExportData } from './ExportData'
import { EXPORT_TABLES } from './dataExport'

vi.mock('@/lib/supabase', async () => ({
  supabase: (await import('@/test/supabaseMock')).supabaseMock,
}))
vi.mock('@/lib/download', () => ({ downloadText: vi.fn() }))

const tx = (i: number, extra = {}) => ({
  id: `t${i}`,
  kind: 'expense',
  account_id: 'a1',
  to_account_id: null,
  category_id: 'c1',
  amount_minor: 150000,
  currency: 'CRC',
  occurred_at: '2026-11-07T18:00:00Z',
  merchant: `Comercio ${i}`,
  note: null,
  status: 'confirmed',
  ...extra,
})

beforeEach(() => {
  vi.clearAllMocks()
  for (const t of EXPORT_TABLES) fakeTables[t] = [{ id: `${t}-1` }]
  fakeTables.accounts = [{ id: 'a1', name: 'Efectivo' }]
  fakeTables.categories = [{ id: 'c1', name: 'Comida' }]
  fakeTables.transactions = Array.from({ length: PAGE_SIZE + 2 }, (_, i) => tx(i))
})

afterEach(() => {
  for (const t of EXPORT_TABLES) fakeTables[t] = []
})

const saved = () => {
  expect(downloadText).toHaveBeenCalledTimes(1)
  const [name = '', text = ''] = vi.mocked(downloadText).mock.calls[0] ?? []
  return { name, text }
}

describe('ExportData', () => {
  it('exports every table to JSON, beyond the 1000-row page', async () => {
    render(<ExportData />)
    await userEvent.click(screen.getByRole('button', { name: 'Todo (JSON)' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Archivo generado')
    const { name, text } = saved()
    expect(name).toMatch(/^finanzas-\d{4}-\d{2}-\d{2}\.json$/)
    const { tables } = JSON.parse(text)
    expect(Object.keys(tables).sort()).toEqual([...EXPORT_TABLES].sort())
    expect(tables.transactions).toHaveLength(PAGE_SIZE + 2)
    expect(tables.loans).toEqual([{ id: 'loans-1' }])
  })

  it('exports all movements to CSV, oldest first and without the discarded ones', async () => {
    fakeTables.transactions = [
      tx(1),
      tx(2, { occurred_at: '2025-01-05T18:00:00Z' }),
      tx(3, { status: 'discarded' }),
    ]
    render(<ExportData />)
    await userEvent.click(screen.getByRole('button', { name: 'Movimientos (CSV)' }))
    await screen.findByRole('status')
    const lines = saved().text.trim().split('\r\n')
    expect(lines).toHaveLength(3)
    expect(lines[1]).toContain('"2025-01-05","Gasto","-1500.00","CRC","Efectivo"')
    expect(lines[2]).toContain('Comercio 1')
  })

  it('saves nothing and says so when a table cannot be read', async () => {
    supabaseMock.from.mockImplementationOnce(() => {
      throw new Error('network')
    })
    render(<ExportData />)
    await userEvent.click(screen.getByRole('button', { name: 'Todo (JSON)' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo exportar')
    expect(downloadText).not.toHaveBeenCalled()
  })
})
