import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { fakeTables, writes } from '@/test/supabaseMock'
import { TransactionFormPage } from './TransactionFormPage'

vi.mock('@/lib/supabase', async () => ({
  supabase: (await import('@/test/supabaseMock')).supabaseMock,
}))

const account = (id: string, name: string, currency: 'CRC' | 'USD') => ({
  id,
  name,
  currency,
  kind: 'checking',
  archived: false,
  card_last4: null,
  color: null,
  opening_balance_minor: 0,
})
const category = (id: string, name: string, kind: 'expense' | 'income') => ({
  id,
  name,
  kind,
  icon: 'shopping-cart',
  color: '#16A34A',
  archived: false,
})

/** Header "Guardar" (the form also has one at the bottom). */
function saveButton(): HTMLElement {
  const [button] = screen.getAllByRole('button', { name: 'Guardar' })
  if (!button) throw new Error('Guardar button not found')
  return button
}

function renderNew(path = '/nuevo') {
  const router = createMemoryRouter(
    [
      { path: '/nuevo', element: <TransactionFormPage /> },
      { path: '/movimientos', element: <h1>Lista</h1> },
    ],
    { initialEntries: [path] },
  )
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

beforeEach(() => {
  localStorage.clear()
  writes.length = 0
  fakeTables.accounts = [account('a-crc', 'BAC', 'CRC'), account('a-usd', 'Ahorro', 'USD')]
  fakeTables.categories = [
    category('c-super', 'Supermercado', 'expense'),
    category('c-rest', 'Restaurantes', 'expense'),
    category('c-sal', 'Salario', 'income'),
  ]
})

describe('TransactionFormPage', () => {
  it('registers an expense with amount + category + Guardar', async () => {
    const router = renderNew()
    const amount = await screen.findByLabelText('Monto en CRC')
    expect(amount).toHaveFocus() // keyboard opens right away on mobile

    await userEvent.type(amount, '15 000')
    await userEvent.click(screen.getByRole('radio', { name: 'Supermercado' })) // tap 1
    await userEvent.click(saveButton()) // tap 2

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/movimientos'))
    expect(writes).toHaveLength(1)
    expect(writes[0]).toMatchObject({
      table: 'transactions',
      op: 'insert',
      payload: {
        kind: 'expense',
        account_id: 'a-crc',
        category_id: 'c-super',
        amount_minor: 1500000,
        currency: 'CRC',
        to_account_id: null,
        to_amount_minor: null,
      },
    })
    expect(localStorage.getItem('tx.lastAccountId')).toBe('a-crc')
  })

  it('shows income categories only for income and validates the amount', async () => {
    renderNew('/nuevo?tipo=ingreso')
    expect(await screen.findByRole('radio', { name: 'Salario' })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Supermercado' })).not.toBeInTheDocument()

    await userEvent.click(saveButton())
    expect(await screen.findByText('Ingresa un monto mayor que cero.')).toBeInTheDocument()
    expect(writes).toHaveLength(0)
  })

  it('asks for the received amount on transfers between currencies', async () => {
    renderNew('/nuevo?tipo=transferencia')
    await userEvent.type(await screen.findByLabelText('Monto en CRC'), '52000')
    await userEvent.selectOptions(screen.getByLabelText('Hacia'), 'a-usd')
    await userEvent.type(screen.getByLabelText('Monto recibido (USD)'), '100')
    await userEvent.click(saveButton())

    await vi.waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]?.payload).toMatchObject({
      kind: 'transfer',
      account_id: 'a-crc',
      to_account_id: 'a-usd',
      category_id: null,
      amount_minor: 5200000,
      to_amount_minor: 10000,
      currency: 'CRC',
    })
  })

  it('switches to colones right under the amount when the last account was in dollars', async () => {
    localStorage.setItem('tx.lastAccountId', 'a-usd')
    renderNew()
    const amount = await screen.findByLabelText('Monto en USD')
    await userEvent.click(screen.getByRole('radio', { name: '₡ Colones' }))
    expect(screen.getByLabelText('Monto en CRC')).toBe(amount)
    expect(screen.getByLabelText('Cuenta')).toHaveValue('a-crc')

    await userEvent.type(amount, '8000')
    await userEvent.click(screen.getByRole('radio', { name: 'Restaurantes' }))
    await userEvent.click(saveButton())
    await vi.waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]?.payload).toMatchObject({
      account_id: 'a-crc',
      currency: 'CRC',
      amount_minor: 800000,
    })
  })

  it('records a dollar expense by choosing Dólares', async () => {
    renderNew()
    await userEvent.click(await screen.findByRole('radio', { name: '$ Dólares' }))
    await userEvent.type(screen.getByLabelText('Monto en USD'), '15,99')
    await userEvent.click(saveButton())
    await vi.waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]?.payload).toMatchObject({
      account_id: 'a-usd',
      currency: 'USD',
      amount_minor: 1599,
    })
  })

  it('explains when there is no account in the chosen currency', async () => {
    fakeTables.accounts = [account('a-usd', 'Tarjeta', 'USD')]
    renderNew()
    await userEvent.click(await screen.findByRole('radio', { name: '₡ Colones' }))
    expect(screen.getByRole('status')).toHaveTextContent('No tienes cuentas en colones.')
    expect(screen.getByRole('link', { name: 'Agregar cuenta' })).toHaveAttribute(
      'href',
      '/ajustes/cuentas/nueva',
    )
  })

  it('asks to create an account first when there are none', async () => {
    fakeTables.accounts = []
    renderNew()
    expect(await screen.findByText('Primero agrega una cuenta')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Agregar cuenta' })).toHaveAttribute(
      'href',
      '/ajustes/cuentas/nueva',
    )
  })
})
