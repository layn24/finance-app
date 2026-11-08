import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { fakeTables } from '@/test/supabaseMock'
import { SummaryPage } from './SummaryPage'

vi.mock('@/lib/supabase', async () => ({
  supabase: (await import('@/test/supabaseMock')).supabaseMock,
}))
// Recharts needs real layout; the chart has its own data table, tested through trendSeries.
vi.mock('./TrendChart', () => ({ TrendChart: () => <div data-testid="trend" /> }))

const norm = (s: string | null | undefined) => (s ?? '').replace(/\s/g, ' ')

function renderSummary() {
  const router = createMemoryRouter([{ path: '/resumen', element: <SummaryPage /> }], {
    initialEntries: ['/resumen?mes=2026-11'],
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-07T18:00:00Z') })
  fakeTables.accounts = [{ id: 'a1', name: 'BAC', currency: 'CRC', archived: false }]
  fakeTables.categories = [
    { id: 'c1', name: 'Supermercado', kind: 'expense', icon: 'shopping-cart', color: '#16A34A' },
    { id: 'c2', name: 'Restaurantes', kind: 'expense', icon: 'utensils', color: '#EA580C' },
  ]
  fakeTables['v_budget_progress'] = [
    {
      budget_id: 'b1',
      category_id: 'c1',
      currency: 'CRC',
      month: '2026-11-01',
      budget_minor: 10000000,
      carry_minor: 0,
      spent_minor: 5200000,
      rollover: false,
    },
    {
      budget_id: 'b2',
      category_id: 'c2',
      currency: 'CRC',
      month: '2026-11-01',
      budget_minor: 5000000,
      carry_minor: 0,
      spent_minor: 6200000,
      rollover: false,
    },
  ]
  fakeTables['v_category_spend'] = [
    { category_id: 'c2', spent_minor: 6200000, tx_count: 3 },
    { category_id: 'c1', spent_minor: 5200000, tx_count: 4 },
    { category_id: null, spent_minor: 600000, tx_count: 1 },
  ]
  fakeTables['v_daily_summary'] = [
    { day: '2026-10-03', expense_minor: 8000000, income_minor: 0 },
    { day: '2026-10-20', expense_minor: 9999999, income_minor: 0 }, // after Oct 7: not compared
    { day: '2026-11-02', expense_minor: 7000000, income_minor: 0 },
    { day: '2026-11-06', expense_minor: 5000000, income_minor: 0 },
  ]
  fakeTables['v_monthly_summary'] = [
    { month: '2026-11-01', expense_minor: 12000000, income_minor: 0 },
  ]
  fakeTables.transactions = []
})

afterEach(() => vi.useRealTimers())

const tile = (label: string) => screen.getByText(label, { selector: 'p' }).closest('div')

describe('SummaryPage', () => {
  it('shows the month as a billete with the amount per remaining day', async () => {
    renderSummary()
    const note = norm(
      (await screen.findByRole('region', { name: /Presupuesto del mes en CRC/ })).textContent,
    )
    // ₡114 000 of ₡150 000 = 76 % by day 7 of 30 → ahead of the month's pace → "Vas justo".
    expect(note).toContain('Te quedan₡36 000')
    expect(note).toContain('de ₡150 000')
    expect(note).toContain('Gastado ₡114 000 · 76 %')
    expect(note).toContain('Vas justo')
    // ₡36 000 left over Nov 7–30 (24 days) → ₡1 500 per day
    const pace = norm(tile('Para el resto del mes')?.textContent)
    expect(pace).toContain('≈ ₡1 500 por día')
    expect(pace).toContain('24 días por delante')
  })

  it('compares spending with the same day of last month (more = worse, in words)', async () => {
    renderSummary()
    await screen.findByText('Gasto del mes')
    const t = norm(tile('Gasto del mes')?.textContent)
    expect(t).toContain('₡120 000')
    expect(t).toContain('₡40 000 (50 %) más que al 7 de octubre')
  })

  it('ranks categories and lists budgets with a text status', async () => {
    renderSummary()
    const rankings = await screen.findAllByRole('list')
    const names = within(rankings[0] as HTMLElement)
      .getAllByRole('listitem')
      .map((li) => norm(li.textContent))
    expect(names[0]).toMatch(/^Restaurantes₡62 000 · 52 %/)
    expect(names[1]).toMatch(/^Supermercado₡52 000 · 43 %/)
    expect(names[2]).toMatch(/^Sin categoría₡6 000 · 5 %/)

    const table = screen.getByRole('table', { name: /Presupuesto, gasto, disponible/ })
    const rows = within(table)
      .getAllByRole('row')
      .slice(1)
      .map((r) => norm(r.textContent))
    expect(rows[0]).toMatch(/Restaurantes.*Te pasaste · 124 %/)
    expect(rows[1]).toMatch(/Supermercado.*Vas bien · 52 %/)
  })

  it('scopes the latest movements to the selected currency', async () => {
    const tx = (id: string, currency: 'CRC' | 'USD', amount: number, merchant: string) => ({
      id,
      kind: 'expense',
      account_id: 'a1',
      to_account_id: null,
      category_id: 'c1',
      amount_minor: amount,
      to_amount_minor: null,
      currency,
      occurred_at: '2026-11-05T18:00:00Z',
      merchant,
      note: null,
      source: 'manual',
      status: 'confirmed',
    })
    fakeTables.transactions = [
      tx('t1', 'CRC', 1500000, 'Automercado'),
      tx('t2', 'USD', 1599, 'Netflix'),
      tx('t3', 'CRC', 800000, 'Soda'),
    ]
    renderSummary()
    const card = (await screen.findByText('Últimos movimientos (CRC)')).closest('[data-slot=card]')
    expect(card).not.toBeNull()
    const merchants = within(card as HTMLElement)
      .getAllByRole('link')
      .map((a) => a.textContent ?? '')
      .filter((t) => /Automercado|Netflix|Soda/.test(t))
    expect(merchants).toHaveLength(2)
    expect(merchants.join(' ')).not.toContain('Netflix')
  })
})
