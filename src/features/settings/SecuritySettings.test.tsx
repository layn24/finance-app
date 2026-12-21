import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { AuthContext } from '@/features/auth/auth-context'
import { LockContext } from '@/features/lock/lock-context'
import { SecuritySettings } from './SecuritySettings'

vi.mock('@/lib/supabase', async () => ({
  supabase: (await import('@/test/supabaseMock')).supabaseMock,
}))

function renderSettings() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext value={{ status: 'ready', email: 'yo@example.com', refresh: async () => {} }}>
        <LockContext value={{ lock: vi.fn() }}>
          <SecuritySettings />
        </LockContext>
      </AuthContext>
    </QueryClientProvider>,
  )
}

beforeEach(() => localStorage.clear())

describe('SecuritySettings', () => {
  it('without a fingerprint reader it keeps the code and offers no passkey button', async () => {
    renderSettings()
    expect(await screen.findByText(/no tiene huella ni bloqueo de pantalla/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Activar huella' })).not.toBeInTheDocument()
  })

  it('offers 1, 5, 15, 30, 60 min and Nunca, with 5 min by default', () => {
    renderSettings()
    const options = screen.getAllByRole('radio').map((r) => r.textContent)
    expect(options).toEqual(['1 min', '5 min', '15 min', '30 min', '60 min', 'Nunca'])
    expect(screen.getByRole('radio', { name: '5 min' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('warns when choosing Nunca and remembers it', async () => {
    renderSettings()
    await userEvent.click(screen.getByRole('radio', { name: 'Nunca' }))
    expect(screen.getByRole('status')).toHaveTextContent('La app no se bloqueará sola')
    expect(localStorage.getItem('lock.timeoutMin')).toBe('0')

    await userEvent.click(screen.getByRole('radio', { name: '5 min' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(localStorage.getItem('lock.timeoutMin')).toBe('5')
  })
})
