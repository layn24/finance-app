import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { fakeTables, writes } from '@/test/supabaseMock'
import { ReviewPage } from './ReviewPage'

vi.mock('@/lib/supabase', async () => ({
  supabase: (await import('@/test/supabaseMock')).supabaseMock,
}))

const tx = (id: string, merchant: string, account_id: string | null) => ({
  id,
  kind: 'expense',
  account_id,
  to_account_id: null,
  category_id: 'c1',
  amount_minor: 1575000,
  to_amount_minor: null,
  currency: 'CRC',
  occurred_at: '2026-11-07T15:00:00Z',
  merchant,
  note: null,
  source: 'email',
  status: 'pending_review',
})

function renderReview() {
  const router = createMemoryRouter([{ path: '/revisar', element: <ReviewPage /> }], {
    initialEntries: ['/revisar'],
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
  fakeTables.accounts = [{ id: 'a1', name: 'Tarjeta BAC', currency: 'CRC', archived: false }]
  fakeTables.categories = [
    { id: 'c1', name: 'Supermercado', kind: 'expense', icon: 'shopping-cart', color: '#16A34A' },
  ]
  fakeTables.transactions = [
    tx('t1', 'AUTOMERCADO', 'a1'),
    tx('t2', 'SODA LA ESQUINA', null),
    { ...tx('t3', 'TIENDA SIN CATEGORIA', 'a1'), category_id: null },
  ]
  fakeTables.email_ingest_log = [
    {
      id: 7,
      received_at: '2026-11-07T16:00:00Z',
      sender_domain: 'tienda.example',
      subject_hint: 'Gracias por su compra',
      result: 'unparsed',
      dismissed_at: null,
    },
  ]
})

describe('ReviewPage', () => {
  it('lists imported movements and unrecognized emails (domain + subject only)', async () => {
    renderReview()
    expect(await screen.findByText('Importados de Gmail (3)')).toBeInTheDocument()
    expect(screen.getByText('Correos no reconocidos (1)')).toBeInTheDocument()
    expect(screen.getByText('Gracias por su compra')).toBeInTheDocument()
    expect(screen.getByText(/tienda\.example/)).toBeInTheDocument()
  })

  it('confirms in one tap when the account is known, otherwise asks to complete it', async () => {
    renderReview()
    await userEvent.click(await screen.findByRole('button', { name: 'Confirmar AUTOMERCADO' }))
    expect(writes).toContainEqual({
      table: 'transactions',
      op: 'update',
      payload: { status: 'confirmed' },
    })
    // Missing account or missing category → "Completar" instead of one-tap confirm
    expect(screen.getAllByText('Falta elegirla')).toHaveLength(2)
    expect(
      screen.queryByRole('button', { name: 'Confirmar TIENDA SIN CATEGORIA' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getAllByRole('link', { name: 'Completar' }).map((a) => a.getAttribute('href')),
    ).toEqual(['/movimientos/t2', '/movimientos/t3'])
  })

  it('discards a movement and dismisses an unrecognized email', async () => {
    renderReview()
    await userEvent.click(await screen.findByRole('button', { name: 'Descartar SODA LA ESQUINA' }))
    expect(writes).toContainEqual({
      table: 'transactions',
      op: 'update',
      payload: { status: 'discarded' },
    })
    await userEvent.click(
      screen.getByRole('button', { name: 'Descartar correo «Gracias por su compra»' }),
    )
    expect(writes.at(-1)).toMatchObject({ table: 'email_ingest_log', op: 'update' })
    expect(Object.keys(writes.at(-1)?.payload as object)).toEqual(['dismissed_at'])
  })

  it('lists purchases in another currency with the original amount and a Registrar link', async () => {
    fakeTables.email_ingest_log = [
      {
        id: 8,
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
    renderReview()
    expect(await screen.findByText('Compras en otra moneda (1)')).toBeInTheDocument()
    expect(screen.queryByText(/Correos no reconocidos/)).not.toBeInTheDocument()
    expect(screen.getByText(/•••• 3333/)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Registrar TIENDA EJEMPLO \(.*25,00/ }),
    ).toHaveAttribute('href', '/nuevo?correo=8')
  })

  it('shows "Todo al día" when there is nothing to review', async () => {
    fakeTables.transactions = []
    fakeTables.email_ingest_log = []
    renderReview()
    expect(await screen.findByText('Todo al día')).toBeInTheDocument()
  })
})
