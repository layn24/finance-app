import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { fakeTables, supabaseMock } from '@/test/supabaseMock'
import { LoanDetailPage } from './LoanDetailPage'

vi.mock('@/lib/supabase', async () => ({
  supabase: (await import('@/test/supabaseMock')).supabaseMock,
}))

const LOAN_ID = '00000000-0000-4000-8000-0000000000f1'
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s/g, ' ')

function renderLoan() {
  const router = createMemoryRouter([{ path: '/prestamos/:id', element: <LoanDetailPage /> }], {
    initialEntries: [`/prestamos/${LOAN_ID}`],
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
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-07T18:00:00Z') })
  fakeTables['v_loan_balance'] = [
    {
      loan_id: LOAN_ID,
      direction: 'borrowed',
      counterparty: 'Banco Nacional',
      currency: 'CRC',
      status: 'active',
      principal_minor: 100000000, // ₡1 000 000
      annual_rate_bps: 1200, // 12 %
      term_months: 12,
      start_date: '2026-10-15',
      payment_day: null,
      installment_minor: null,
      note: null,
      paid_principal_minor: 0,
      paid_interest_minor: 0,
      paid_fees_minor: 0,
      outstanding_minor: 100000000,
      payments_count: 0,
    },
  ]
  fakeTables.loan_payments = []
  fakeTables.accounts = [
    { id: 'a-crc', name: 'BAC', currency: 'CRC', archived: false, kind: 'checking' },
    { id: 'a-usd', name: 'Dólares', currency: 'USD', archived: false, kind: 'checking' },
  ]
  fakeTables.categories = [{ id: 'c-exp', name: 'Préstamos', kind: 'expense', archived: false }]
})

afterEach(() => vi.useRealTimers())

describe('LoanDetailPage', () => {
  it('shows the balance, the computed installment and the next due date', async () => {
    renderLoan()
    expect(await screen.findByText('₡1 000 000,00', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText('Cuota', { selector: 'dt' }).nextElementSibling).toHaveTextContent(
      '₡88 848,79',
    )
    expect(norm(screen.getByText(/Próxima cuota/).textContent)).toMatch(/15 nov 2026/)
    expect(screen.getByText('Tabla de amortización (12 cuotas)')).toBeInTheDocument()
  })

  it('records a payment split into principal and interest, with a linked expense', async () => {
    renderLoan()
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar pago' }))
    expect(screen.getByLabelText('Monto pagado (₡)')).toHaveValue('88848,79')
    expect(screen.getByLabelText('Interés')).toHaveValue('10000') // 1 % of ₡1 000 000
    expect(norm(screen.getByText(/Abono a capital/).textContent)).toContain('₡78 848,79')
    // Only colones accounts can be linked to a colones loan
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'BAC',
      'Sin categoría',
      'Préstamos',
    ])

    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() => expect(supabaseMock.rpc).toHaveBeenCalled())
    expect(supabaseMock.rpc).toHaveBeenCalledWith('record_loan_payment', {
      p_loan_id: LOAN_ID,
      p_paid_at: '2026-11-07',
      p_principal_minor: 7884879,
      p_interest_minor: 1000000,
      p_fees_minor: 0,
      p_note: undefined,
      p_account_id: 'a-crc',
      p_category_id: undefined,
    })
  })

  it('does not allow paying more principal than what is owed', async () => {
    renderLoan()
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar pago' }))
    const total = screen.getByLabelText('Monto pagado (₡)')
    await userEvent.clear(total)
    await userEvent.type(total, '2 000 000')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El capital no puede superar el saldo pendiente',
    )
    expect(supabaseMock.rpc).not.toHaveBeenCalled()
  })

  it('handles money lent to a person: due date, repayment without interest, no income by default', async () => {
    fakeTables['v_loan_balance'] = [
      {
        loan_id: LOAN_ID,
        direction: 'lent',
        counterparty: 'Juan',
        currency: 'CRC',
        status: 'active',
        principal_minor: 15000000, // ₡150 000
        annual_rate_bps: 0,
        term_months: null,
        start_date: '2026-09-01',
        payment_day: null,
        installment_minor: null,
        due_date: '2026-10-31',
        note: null,
        paid_principal_minor: 5000000,
        paid_interest_minor: 0,
        paid_fees_minor: 0,
        outstanding_minor: 10000000,
        payments_count: 1,
      },
    ]
    renderLoan()
    expect(norm((await screen.findByText(/Vencido desde el/)).textContent)).toMatch(/31 oct 2026/)
    expect(screen.queryByText('Tasa anual')).not.toBeInTheDocument()
    expect(screen.queryByText(/Tabla de amortización/)).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Registrar devolución' }))
    expect(screen.queryByLabelText('Interés')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Monto devuelto (₡)')).toHaveValue('')
    expect(screen.getByRole('checkbox')).not.toBeChecked()

    await userEvent.click(screen.getByRole('button', { name: /^Todo \(₡100\s000,00\)$/ }))
    expect(screen.getByLabelText('Monto devuelto (₡)')).toHaveValue('100000')
    expect(norm(screen.getByText(/Te quedarán debiendo/).textContent)).toContain('₡0,00')

    await userEvent.clear(screen.getByLabelText('Monto devuelto (₡)'))
    await userEvent.type(screen.getByLabelText('Monto devuelto (₡)'), '40 000')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() => expect(supabaseMock.rpc).toHaveBeenCalled())
    expect(supabaseMock.rpc).toHaveBeenCalledWith(
      'record_loan_payment',
      expect.objectContaining({
        p_principal_minor: 4000000,
        p_interest_minor: 0,
        p_fees_minor: 0,
        p_account_id: undefined,
      }),
    )
  })

  it('edits a repayment instead of deleting it', async () => {
    fakeTables['v_loan_balance'] = [
      {
        loan_id: LOAN_ID,
        direction: 'lent',
        counterparty: 'Juan',
        currency: 'CRC',
        status: 'active',
        principal_minor: 15000000,
        annual_rate_bps: 0,
        term_months: null,
        start_date: '2026-09-01',
        payment_day: null,
        installment_minor: null,
        due_date: null,
        note: null,
        paid_principal_minor: 5000000,
        paid_interest_minor: 0,
        paid_fees_minor: 0,
        outstanding_minor: 10000000,
        payments_count: 1,
      },
    ]
    fakeTables.loan_payments = [
      {
        id: 'p1',
        loan_id: LOAN_ID,
        paid_at: '2026-11-05',
        principal_minor: 5000000,
        interest_minor: 0,
        fees_minor: 0,
        note: null,
        transactions: [],
      },
    ]
    renderLoan()
    await userEvent.click(await screen.findByRole('button', { name: /^Editar pago del/ }))
    expect(screen.getByRole('heading', { name: 'Editar devolución' })).toBeInTheDocument()
    const total = screen.getByLabelText('Monto devuelto (₡)')
    expect(total).toHaveValue('50000')
    // While editing, the limit is the balance plus this same payment (₡100 000 + ₡50 000)
    expect(screen.getByRole('button', { name: /^Todo \(₡150\s000,00\)$/ })).toBeInTheDocument()

    await userEvent.clear(total)
    await userEvent.type(total, '45 000')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() => expect(supabaseMock.rpc).toHaveBeenCalled())
    expect(supabaseMock.rpc).toHaveBeenCalledWith('update_loan_payment', {
      p_payment_id: 'p1',
      p_paid_at: '2026-11-05',
      p_principal_minor: 4500000,
      p_interest_minor: 0,
      p_fees_minor: 0,
      p_note: undefined,
    })
  })
})
