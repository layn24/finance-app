import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { setFakeAuth } from '@/test/supabaseMock'
import { routes } from './router'

vi.mock('@/lib/supabase', async () => ({
  supabase: (await import('@/test/supabaseMock')).supabaseMock,
}))

vi.mock('virtual:pwa-register', () => ({ registerSW: vi.fn() }))

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

beforeEach(() => {
  localStorage.clear()
  setFakeAuth({})
})

describe('AppLayout', () => {
  it('renders the home page with navigation and the new-transaction button', async () => {
    renderAt('/')
    expect(await screen.findByRole('heading', { name: /^Inicio/ })).toBeInTheDocument()
    expect(screen.getAllByRole('navigation', { name: 'Navegación principal' })).toHaveLength(2)
    // Bottom nav (+) and side nav button; CSS picks one per breakpoint.
    const newLinks = screen.getAllByRole('link', { name: /Nuevo movimiento/ })
    expect(newLinks).toHaveLength(2)
    newLinks.forEach((link) => expect(link).toHaveAttribute('href', '/nuevo'))
  })

  it('moves focus to the new screen title after navigating (not on first load)', async () => {
    const router = renderAt('/')
    const home = await screen.findByRole('heading', { name: /^Inicio/, level: 1 })
    expect(home).not.toHaveFocus()

    await router.navigate('/mas')
    const more = await screen.findByRole('heading', { name: 'Más', level: 1 })
    await vi.waitFor(() => expect(more).toHaveFocus())
  })

  it('starts a newly opened screen at the top', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const router = renderAt('/')
    await screen.findByRole('heading', { name: /^Inicio/, level: 1 })
    scrollTo.mockClear()
    await router.navigate('/mas')
    await screen.findByRole('heading', { name: 'Más', level: 1 })
    await vi.waitFor(() => expect(scrollTo).toHaveBeenCalledWith(0, 0))
    scrollTo.mockRestore()
  })

  it('shows a Spanish not-found page for unknown routes', () => {
    renderAt('/no-existe')
    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })
})

describe('route guards', () => {
  it('sends signed-out users to the login page', async () => {
    setFakeAuth({ session: false })
    const router = renderAt('/movimientos')
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('requires TOTP verification at aal1 when a factor exists', async () => {
    setFakeAuth({ currentLevel: 'aal1', nextLevel: 'aal2' })
    const router = renderAt('/')
    expect(
      await screen.findByRole('heading', { name: 'Verificación en dos pasos' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/mfa/verificar')
  })

  it('requires enrolling TOTP at aal1 without factors', async () => {
    setFakeAuth({ currentLevel: 'aal1', nextLevel: 'aal1' })
    const router = renderAt('/')
    await screen.findByRole('status')
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/mfa/enrolar'))
  })

  it('keeps an aal2 user away from the login page', async () => {
    const router = renderAt('/login')
    expect(await screen.findByRole('heading', { name: /^Inicio/ })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })

  it('starts locked after a long absence', async () => {
    localStorage.setItem('lock.lastActivity', String(Date.now() - 6 * 60_000))
    renderAt('/')
    expect(await screen.findByRole('heading', { name: 'App bloqueada' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /^Inicio/ })).not.toBeInTheDocument()
  })
})
