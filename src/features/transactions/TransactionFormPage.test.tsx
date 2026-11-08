import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { fakeTables, writes } from '@/test/supabaseMock'
import { refreshQueue, resetQueueForTests } from '@/features/offline/queue'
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
      { path: '/movimientos/:id', element: <TransactionFormPage /> },
      { path: '/movimientos', element: <h1>Lista</h1> },
      { path: '/revisar', element: <h1>Revisar</h1> },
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
  resetQueueForTests()
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
  localStorage.clear()
  writes.length = 0
  fakeTables.transactions = []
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
    // No autofocus: the keyboard only opens when the user taps the amount (user preference).
    expect(amount).not.toHaveFocus()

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

  it('without connection, a new expense is kept on the device instead of failing', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    const router = renderNew()
    await userEvent.type(await screen.findByLabelText('Monto en CRC'), '2 500')
    await userEvent.click(screen.getByRole('radio', { name: 'Supermercado' }))
    await userEvent.click(saveButton())
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/movimientos'))
    expect(writes).toHaveLength(0)
    const queued = await refreshQueue()
    expect(queued).toHaveLength(1)
    expect(queued[0]).toMatchObject({
      userId: 'user-1',
      input: { amount_minor: 250000, account_id: 'a-crc', category_id: 'c-super' },
    })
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
    await userEvent.click(screen.getByRole('radio', { name: 'Supermercado' }))
    await userEvent.click(saveButton())
    await vi.waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]?.payload).toMatchObject({
      account_id: 'a-usd',
      currency: 'USD',
      amount_minor: 1599,
    })
  })

  it('blocks saving an edit while the chosen currency has no account', async () => {
    fakeTables.accounts = [account('a-usd', 'Tarjeta', 'USD')]
    fakeTables.transactions = [
      {
        id: '00000000-0000-4000-8000-000000000001',
        kind: 'expense',
        account_id: 'a-usd',
        to_account_id: null,
        category_id: 'c-super',
        amount_minor: 1599,
        to_amount_minor: null,
        currency: 'USD',
        occurred_at: '2026-11-05T15:00:00.000Z',
        merchant: 'Netflix',
        note: null,
        source: 'manual',
        status: 'confirmed',
      },
    ]
    renderNew('/movimientos/00000000-0000-4000-8000-000000000001')
    const amount = await screen.findByLabelText('Monto en USD')
    await userEvent.click(screen.getByRole('radio', { name: '₡ Colones' }))

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('No tienes cuentas en colones')
    expect(alert).toHaveTextContent('No se puede guardar este movimiento en colones')
    expect(within(alert).getByRole('link', { name: 'Agregar cuenta en colones' })).toHaveAttribute(
      'href',
      '/ajustes/cuentas/nueva',
    )
    expect(screen.getByLabelText('Monto en CRC')).toBe(amount)
    for (const b of screen.getAllByRole('button', { name: 'Guardar' })) expect(b).toBeDisabled()

    await userEvent.type(amount, '{enter}') // Enter must not save either
    expect(writes).toHaveLength(0)

    await userEvent.click(within(alert).getByRole('button', { name: 'Seguir en dólares' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    for (const b of screen.getAllByRole('button', { name: 'Guardar' })) expect(b).toBeEnabled()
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

  it('confirms a pending Gmail import on save, suggesting an account in its currency', async () => {
    fakeTables.transactions = [
      {
        id: '00000000-0000-4000-8000-000000000002',
        kind: 'expense',
        account_id: null,
        to_account_id: null,
        category_id: null,
        amount_minor: 1599,
        to_amount_minor: null,
        currency: 'USD',
        occurred_at: '2026-11-05T15:00:00.000Z',
        merchant: 'NETFLIX.COM',
        note: null,
        source: 'email',
        status: 'pending_review',
      },
    ]
    const router = renderNew('/movimientos/00000000-0000-4000-8000-000000000002')
    await screen.findByLabelText('Monto en USD')
    expect(screen.getByLabelText('Cuenta')).toHaveValue('a-usd')
    // The bank's currency is fixed for imported receipts
    expect(screen.getByRole('radio', { name: '₡ Colones' })).toBeDisabled()
    expect(screen.getByText(/viene del comprobante del banco/)).toBeInTheDocument()
    const [confirm] = screen.getAllByRole('button', { name: 'Confirmar' })
    // Without a category it cannot be completed
    await userEvent.click(confirm as HTMLElement)
    expect(await screen.findByText('Elige una categoría.')).toBeInTheDocument()
    expect(writes).toHaveLength(0)
    await userEvent.click(screen.getByRole('radio', { name: 'Supermercado' }))
    await userEvent.click(confirm as HTMLElement)
    await vi.waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toMatchObject({
      table: 'transactions',
      op: 'update',
      payload: {
        account_id: 'a-usd',
        category_id: 'c-super',
        currency: 'USD',
        amount_minor: 1599,
        status: 'confirmed',
      },
    })
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/revisar'))
  })

  it('an imported receipt in a currency without accounts cannot switch currency or be saved', async () => {
    fakeTables.accounts = [account('a-crc', 'BAC', 'CRC')]
    fakeTables.transactions = [
      {
        id: '00000000-0000-4000-8000-000000000003',
        kind: 'expense',
        account_id: null,
        to_account_id: null,
        category_id: 'c-super',
        amount_minor: 1599,
        to_amount_minor: null,
        currency: 'USD',
        occurred_at: '2026-11-05T15:00:00.000Z',
        merchant: 'NETFLIX.COM',
        note: null,
        source: 'email',
        status: 'pending_review',
      },
    ]
    renderNew('/movimientos/00000000-0000-4000-8000-000000000003')
    expect(await screen.findByText('No tienes cuentas en dólares')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Seguir en/ })).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '₡ Colones' })).toBeDisabled()
    for (const b of screen.getAllByRole('button', { name: 'Confirmar' })) expect(b).toBeDisabled()
  })

  it('a foreign-currency purchase can be recorded in either currency', async () => {
    fakeTables.email_ingest_log = [
      {
        id: 42,
        received_at: '2026-11-04T22:00:00Z',
        sender_domain: 'baccredomatic.cr',
        subject_hint: null,
        original_amount_minor: 2500,
        original_currency: 'EUR',
        merchant: 'TIENDA EJEMPLO',
        occurred_at: '2026-11-04T21:53:00Z',
        card_last4: null,
        result: 'unparsed',
        dismissed_at: null,
      },
    ]
    renderNew('/nuevo?correo=42')
    await screen.findByText(/Compra en otra moneda/)
    expect(screen.getByRole('radio', { name: '₡ Colones' })).toBeEnabled()
    expect(screen.getByRole('radio', { name: '$ Dólares' })).toBeEnabled()
    expect(screen.queryByText(/viene del comprobante del banco/)).not.toBeInTheDocument()
  })

  it('registers a foreign-currency purchase from "Por revisar" and dismisses the email', async () => {
    fakeTables.accounts = [
      account('a-crc', 'BAC', 'CRC'),
      { ...account('a-card', 'Mastercard', 'USD'), card_last4: '3333' },
    ]
    fakeTables.email_ingest_log = [
      {
        id: 41,
        received_at: '2026-11-04T22:00:00Z',
        sender_domain: 'baccredomatic.cr',
        subject_hint: null,
        original_amount_minor: 2500,
        original_currency: 'EUR',
        merchant: 'TIENDA EJEMPLO',
        occurred_at: '2026-11-04T21:53:00Z',
        card_last4: '3333',
        result: 'unparsed',
        dismissed_at: null,
      },
    ]
    const router = renderNew('/nuevo?correo=41')
    // Original amount as a reference; account by card digits; merchant, date and note prefilled
    expect(await screen.findByText(/Compra en otra moneda/)).toHaveTextContent(/25,00/)
    expect(screen.getByLabelText('Monto en USD')).toHaveValue('')
    expect(screen.getByLabelText(/Comercio/)).toHaveValue('TIENDA EJEMPLO')

    await userEvent.type(screen.getByLabelText('Monto en USD'), '27.10')
    await userEvent.click(screen.getByRole('radio', { name: 'Supermercado' }))
    await userEvent.click(saveButton())

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/revisar'))
    expect(writes[0]).toMatchObject({
      table: 'transactions',
      op: 'insert',
      payload: {
        account_id: 'a-card',
        currency: 'USD',
        amount_minor: 2710,
        merchant: 'TIENDA EJEMPLO',
      },
    })
    expect(String((writes[0]?.payload as { note: string }).note)).toMatch(/^Compra en .*25,00/)
    expect(writes[1]).toMatchObject({ table: 'email_ingest_log', op: 'update' })
    expect(Object.keys(writes[1]?.payload as object)).toEqual(['dismissed_at'])
  })
})
