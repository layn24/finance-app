import { renderBootError } from './bootError'

let notify: () => void = () => {}
let waiting = false
vi.mock('./updates', () => ({
  hasUpdate: () => waiting,
  applyUpdate: vi.fn(),
  subscribeUpdates: (l: () => void) => {
    notify = l
    return () => {}
  },
}))

describe('renderBootError', () => {
  it('offers a retry, and an update as soon as a new version is detected', () => {
    const root = document.createElement('div')
    renderBootError(root)
    expect(root.querySelector('[role="alert"] h1')?.textContent).toBe('No se pudo cargar la app')
    const button = root.querySelector('button')
    expect(button?.textContent).toBe('Reintentar')
    waiting = true
    notify()
    expect(button?.textContent).toBe('Actualizar a la nueva versión')
  })
})
