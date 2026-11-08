import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { resetQueueForTests } from '@/features/offline/queue'
import { fakeTables, writes } from '@/test/supabaseMock'
import { TransactionsPage } from './TransactionsPage'

vi.mock('@/lib/supabase', async () => ({
  supabase: (await import('@/test/supabaseMock')).supabaseMock,
}))

const tx = (id: string, merchant: string, loan_payment_id: string | null = null) => ({
  id,
  kind: 'expense',
  account_id: 'a1',
  to_account_id: null,
  category_id: 'c1',
  amount_minor: 150000,
  to_amount_minor: null,
  currency: 'CRC',
  occurred_at: '2026-11-07T18:00:00.000Z',
  merchant,
  note: null,
  source: 'manual',
  status: 'confirmed',
  loan_payment_id,
})

function renderPage() {
  const router = createMemoryRouter([{ path: '/movimientos', element: <TransactionsPage /> }], {
    initialEntries: ['/movimientos'],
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
  resetQueueForTests()
  writes.length = 0
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
  fakeTables.accounts = [{ id: 'a1', name: 'BAC', currency: 'CRC', archived: false }]
  fakeTables.categories = [{ id: 'c1', name: 'Comidas', kind: 'expense', icon: 'utensils' }]
  fakeTables.transactions = [
    tx('t1', 'SODA'),
    tx('t2', 'PANADERIA'),
    tx('t3', 'PAGO PRESTAMO', 'lp1'),
  ]
})

describe('TransactionsPage — bulk delete', () => {
  it('selects several movements and deletes them after confirming', async () => {
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Seleccionar' }))

    // Rows become checkboxes; loan payments can't be selected (managed from Préstamos)
    expect(screen.getByRole('checkbox', { name: /PAGO PRESTAMO/ })).toBeDisabled()
    await userEvent.click(screen.getByRole('checkbox', { name: /SODA/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /PANADERIA/ }))
    expect(screen.getByText('2 seleccionados')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
    expect(screen.getByText('¿Eliminar 2 movimientos?')).toBeInTheDocument()
    expect(writes).toHaveLength(0)
    const [, confirm] = screen.getAllByRole('button', { name: 'Eliminar', hidden: true })
    await userEvent.click(confirm as HTMLElement)

    await vi.waitFor(() =>
      expect(writes).toContainEqual({ table: 'transactions', op: 'delete', payload: undefined }),
    )
    // Selection mode ends after deleting
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Seleccionar' })).toBeInTheDocument(),
    )
  })

  it('"Marcar todos" selects every deletable movement', async () => {
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Seleccionar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Marcar todos' }))
    expect(screen.getByText('2 seleccionados')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Desmarcar' }))
    expect(screen.getByText('Toca los movimientos')).toBeInTheDocument()
  })

  it('without connection, the list explains why it does not load', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    window.dispatchEvent(new Event('offline'))
    renderPage()
    expect(await screen.findByText('Sin conexión a internet')).toBeInTheDocument()
    expect(screen.queryByText('Cargando…')).not.toBeInTheDocument()
  })
})
