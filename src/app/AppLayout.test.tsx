import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { routes } from './router'

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}))

function renderAt(path: string) {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />)
}

describe('AppLayout', () => {
  it('renders the home page with navigation and the new-transaction button', () => {
    renderAt('/')
    expect(screen.getByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
    expect(screen.getAllByRole('navigation', { name: 'Navegación principal' })).toHaveLength(2)
    // Bottom nav (+) and side nav button; CSS picks one per breakpoint.
    const newLinks = screen.getAllByRole('link', { name: /Nuevo movimiento/ })
    expect(newLinks).toHaveLength(2)
    newLinks.forEach((link) => expect(link).toHaveAttribute('href', '/nuevo'))
  })

  it('shows a Spanish not-found page for unknown routes', () => {
    renderAt('/no-existe')
    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })
})
