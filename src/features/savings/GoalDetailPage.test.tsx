import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { fakeTables, writes } from '@/test/supabaseMock'
import { GoalDetailPage } from './GoalDetailPage'

vi.mock('@/lib/supabase', async () => ({
  supabase: (await import('@/test/supabaseMock')).supabaseMock,
}))

const GOAL_ID = '00000000-0000-4000-8000-0000000000a1'
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s/g, ' ')

function renderGoal() {
  const router = createMemoryRouter([{ path: '/ahorros/:id', element: <GoalDetailPage /> }], {
    initialEntries: [`/ahorros/${GOAL_ID}`],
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
  writes.length = 0
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-07T18:00:00Z') })
  fakeTables.accounts = []
  fakeTables['v_savings_progress'] = [
    {
      goal_id: GOAL_ID,
      name: 'Fondo de emergencia',
      currency: 'CRC',
      target_minor: 100000000,
      target_date: '2027-06-30',
      account_id: null,
      icon: 'shield-check',
      color: '#0F766E',
      archived: false,
      saved_minor: 30000000,
    },
  ]
  fakeTables.savings_movements = [
    {
      id: 'm1',
      goal_id: GOAL_ID,
      amount_minor: 30000000,
      occurred_at: '2026-11-01T18:00:00Z',
      note: 'Aguinaldo',
    },
  ]
})

afterEach(() => vi.useRealTimers())

describe('GoalDetailPage', () => {
  it('shows progress, the suggested monthly contribution and the history', async () => {
    renderGoal()
    expect(await screen.findByText(/de ₡1 000 000,00 · 30 %/)).toBeInTheDocument()
    // ₡700 000 left over Nov 2026 – Jun 2027 (8 months) → ₡87 500
    const plan = screen.getByText(/al mes durante 8 meses/).closest('p')
    expect(norm(plan?.textContent)).toBe('Aporta ₡87 500,00 al mes durante 8 meses')
    expect(screen.getByText(/Aguinaldo/)).toBeInTheDocument()
  })

  it('records a contribution as a positive amount', async () => {
    renderGoal()
    await userEvent.click(await screen.findByRole('button', { name: 'Aportar' }))
    await userEvent.type(screen.getByLabelText('Monto (₡)'), '50 000')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toMatchObject({
      table: 'savings_movements',
      op: 'insert',
      payload: { goal_id: GOAL_ID, amount_minor: 5000000, note: null },
    })
  })

  it('does not allow withdrawing more than what is saved', async () => {
    renderGoal()
    await userEvent.click(await screen.findByRole('button', { name: 'Retirar' }))
    await userEvent.type(screen.getByLabelText('Monto (₡)'), '300 001')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(norm((await screen.findByText(/Solo tienes/)).textContent)).toBe(
      'Solo tienes ₡300 000,00 ahorrados en esta meta.',
    )
    expect(writes).toHaveLength(0)

    await userEvent.clear(screen.getByLabelText('Monto (₡)'))
    await userEvent.type(screen.getByLabelText('Monto (₡)'), '100 000')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]?.payload).toMatchObject({ amount_minor: -10000000 })
  })

  it('edits a contribution instead of deleting it, keeping the original time', async () => {
    renderGoal()
    await userEvent.click(await screen.findByRole('button', { name: /^Editar aporte del/ }))
    expect(screen.getByRole('heading', { name: 'Editar aporte' })).toBeInTheDocument()
    const amount = screen.getByLabelText('Monto (₡)')
    expect(amount).toHaveValue('300000')
    await userEvent.clear(amount)
    await userEvent.type(amount, '250 000')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toMatchObject({
      table: 'savings_movements',
      op: 'update',
      payload: { amount_minor: 25000000, occurred_at: '2026-11-01T18:00:00Z', note: 'Aguinaldo' },
    })
  })

  it('limits an edited withdrawal to what would be saved without it', async () => {
    // Saved ₡200 000 = +₡300 000 − ₡100 000; editing the withdrawal can take up to ₡300 000.
    fakeTables['v_savings_progress'] = [
      { ...(fakeTables['v_savings_progress']?.[0] as object), saved_minor: 20000000 },
    ]
    fakeTables.savings_movements = [
      {
        id: 'm2',
        goal_id: GOAL_ID,
        amount_minor: -10000000,
        occurred_at: '2026-11-03T18:00:00Z',
        note: null,
      },
      {
        id: 'm1',
        goal_id: GOAL_ID,
        amount_minor: 30000000,
        occurred_at: '2026-11-01T18:00:00Z',
        note: null,
      },
    ]
    renderGoal()
    await userEvent.click(await screen.findByRole('button', { name: /^Editar retiro del/ }))
    const amount = screen.getByLabelText('Monto (₡)')
    await userEvent.clear(amount)
    await userEvent.type(amount, '300 001')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(norm((await screen.findByText(/Solo tienes/)).textContent)).toBe(
      'Solo tienes ₡300 000,00 ahorrados en esta meta.',
    )
    await userEvent.clear(amount)
    await userEvent.type(amount, '300 000')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]?.payload).toMatchObject({ amount_minor: -30000000 })
  })
})
