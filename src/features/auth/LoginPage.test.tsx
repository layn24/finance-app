import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { supabaseMock } from '@/test/supabaseMock'
import { AuthContext } from './auth-context'
import { LoginPage } from './LoginPage'

vi.mock('@/lib/supabase', async () => ({
  supabase: (await import('@/test/supabaseMock')).supabaseMock,
}))

const refresh = vi.fn(async () => {})

function renderLogin() {
  render(
    <AuthContext value={{ status: 'signedOut', email: null, refresh }}>
      <LoginPage />
    </AuthContext>,
  )
}

beforeEach(() => vi.clearAllMocks())

describe('LoginPage', () => {
  it('validates fields in Spanish before calling Supabase', async () => {
    renderLogin()
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText('Ingresa un correo válido.')).toBeInTheDocument()
    expect(screen.getByText('Ingresa tu contraseña.')).toBeInTheDocument()
    expect(supabaseMock.auth.signInWithPassword).not.toHaveBeenCalled()
  })

  it('shows a generic error for wrong credentials', async () => {
    supabaseMock.auth.signInWithPassword.mockResolvedValueOnce({
      data: {},
      error: { status: 400, code: 'invalid_credentials' },
    })
    renderLogin()
    await userEvent.type(screen.getByLabelText('Correo'), 'yo@example.com')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'incorrecta')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.')
    expect(refresh).not.toHaveBeenCalled()
  })

  it('signs in and refreshes the auth state', async () => {
    renderLogin()
    await userEvent.type(screen.getByLabelText('Correo'), 'yo@example.com')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'una-clave-larga')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await vi.waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(supabaseMock.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'yo@example.com',
      password: 'una-clave-larga',
    })
  })

  it('toggles password visibility with an accessible button', async () => {
    renderLogin()
    const input = screen.getByLabelText('Contraseña')
    expect(input).toHaveAttribute('type', 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }))
    expect(input).toHaveAttribute('type', 'text')
  })
})
