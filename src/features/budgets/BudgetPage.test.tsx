import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { fakeTables } from '@/test/supabaseMock'
import { BudgetPage } from './BudgetPage'

vi.mock('@/lib/supabase', async () => ({
  supabase: (await import('@/test/supabaseMock')).supabaseMock,
}))

const norm = (s: string | null) => (s ?? '').replace(/\s/g, ' ')

function renderPage() {
  const router = createMemoryRouter([{ path: '/presupuesto', element: <BudgetPage /> }], {
    initialEntries: ['/presupuesto?mes=2026-11'],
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
  fakeTables.categories = [
    { id: 'c1', name: 'Supermercado', kind: 'expense', icon: 'shopping-cart', color: '#16A34A' },
    { id: 'c2', name: 'Restaurantes', kind: 'expense', icon: 'utensils', color: '#EA580C' },
    { id: 'c3', name: 'Transporte', kind: 'expense', icon: 'bus', color: '#2563EB' },
  ]
  fakeTables['v_budget_progress'] = [
    // 52 % → Vas bien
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
    // 124 % → Te pasaste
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
    // 85 % of (budget + carry) → Cerca del límite
    {
      budget_id: 'b3',
      category_id: 'c3',
      currency: 'CRC',
      month: '2026-11-01',
      budget_minor: 1000000,
      carry_minor: 1000000,
      spent_minor: 1700000,
      rollover: true,
    },
  ]
  fakeTables.budgets = []
})

describe('BudgetPage', () => {
  it('shows each category with its state in text, worst first', async () => {
    renderPage()
    const links = await screen.findAllByRole('link', { name: /de ₡/ })
    // The % is joined with a non-breaking space; compare with normal spaces.
    expect(links.map((l) => norm(within(l).getByText(/·\s\d+\s%/).textContent))).toEqual([
      'Te pasaste · 124 %',
      'Cerca del límite · 85 %',
      'Vas bien · 52 %',
    ])
    expect(norm(links[0]?.textContent ?? null)).toContain('₡12 000 de más')
    expect(norm(links[1]?.textContent ?? null)).toContain('incluye ₡10 000 del mes anterior')
  })

  it('totals budget + carry against spending', async () => {
    renderPage()
    // limit 100 000 + 50 000 + 20 000 = 170 000; spent 52 000 + 62 000 + 17 000 = 131 000
    expect(norm(await screen.findByText(/^Gastado/).then((e) => e.textContent))).toBe(
      'Gastado ₡131 000 · 77 %',
    )
    // The billete: what's left (170 000 − 131 000) and the limit.
    const note = norm(
      screen.getByRole('region', { name: /Presupuesto del mes en CRC/ }).textContent,
    )
    expect(note).toContain('Te quedan₡39 000')
    expect(note).toContain('de ₡170 000')
    expect(screen.getByRole('heading', { name: /noviembre/i })).toBeInTheDocument()
  })

  it('offers to copy the previous month when this one is empty', async () => {
    fakeTables['v_budget_progress'] = []
    fakeTables.budgets = [{ category_id: 'c1', currency: 'CRC' }]
    renderPage()
    expect(await screen.findByText('Sin presupuesto para este mes')).toBeInTheDocument()
    expect(
      await screen.findByRole('button', { name: 'Copiar del mes anterior' }),
    ).toBeInTheDocument()
  })
})
