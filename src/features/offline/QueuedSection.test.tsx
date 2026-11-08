import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { LogoutButton } from '@/features/auth/LogoutButton'
import { fakeTables, supabaseMock } from '@/test/supabaseMock'
import { enqueue, refreshQueue, resetQueueForTests } from './queue'
import { QueuedSection } from './QueuedSection'

vi.mock('@/lib/supabase', async () => ({
  supabase: (await import('@/test/supabaseMock')).supabaseMock,
}))

const item = (id: string, error?: string) => ({
  id,
  userId: 'user-1',
  queuedAt: '2026-11-07T18:00:00.000Z',
  error,
  input: {
    kind: 'expense' as const,
    account_id: 'a1',
    to_account_id: null,
    category_id: 'c1',
    amount_minor: 250000,
    to_amount_minor: null,
    currency: 'CRC' as const,
    occurred_at: '2026-11-07T18:00:00.000Z',
    merchant: id === 'q1' ? 'SODA' : 'PANADERIA',
    note: null,
  },
})

function renderWithQuery(ui: React.ReactNode) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {ui}
    </QueryClientProvider>,
  )
}

beforeEach(async () => {
  resetQueueForTests()
  Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
  fakeTables.accounts = [{ id: 'a1', name: 'BAC', currency: 'CRC', archived: false }]
  fakeTables.categories = [{ id: 'c1', name: 'Comidas', kind: 'expense' }]
  await enqueue(item('q1'))
  await enqueue(item('q2', 'La cuenta o la categoría ya no existe.'))
})

describe('QueuedSection', () => {
  it('lists what is waiting, flags rejected ones and asks before discarding', async () => {
    renderWithQuery(<QueuedSection />)
    expect(screen.getByText('Por enviar (2)')).toBeInTheDocument()
    expect(screen.getByText('La cuenta o la categoría ya no existe.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Enviar ahora/ })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Descartar SODA (no se enviará)' }))
    await userEvent.click(screen.getByRole('button', { name: 'Descartar', hidden: true }))
    await vi.waitFor(async () => expect(await refreshQueue()).toHaveLength(1))
  })
})

describe('LogoutButton', () => {
  it('warns before signing out with movements not sent yet', async () => {
    renderWithQuery(<LogoutButton />)
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(screen.getByText('Hay movimientos sin enviar')).toBeInTheDocument()
    expect(supabaseMock.auth.signOut).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión igual', hidden: true }))
    await vi.waitFor(() => expect(supabaseMock.auth.signOut).toHaveBeenCalled())
  })
})
