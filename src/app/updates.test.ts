const updateSW = vi.fn(() => Promise.resolve())
type Options = {
  onNeedRefresh?: () => void
  onRegisteredSW?: (url: string, reg: ServiceWorkerRegistration | undefined) => void
}
let options: Options = {}
vi.mock('virtual:pwa-register', () => ({
  registerSW: (o: Options) => {
    options = o
    return updateSW
  },
}))

const reload = vi.fn()
const waitingWorker = Object.assign(new EventTarget(), {
  state: 'installed',
  postMessage: vi.fn(),
})
const swContainer = Object.assign(new EventTarget(), { controller: null as object | null })

beforeAll(() => {
  Object.defineProperty(window, 'location', { value: { reload }, configurable: true })
  Object.defineProperty(navigator, 'serviceWorker', { value: swContainer, configurable: true })
})

// Fresh module state (updating flag, registration) for each case.
async function load(reg: Partial<ServiceWorkerRegistration> | undefined) {
  vi.resetModules()
  reload.mockClear()
  updateSW.mockClear()
  waitingWorker.postMessage.mockClear()
  const mod = await import('./updates')
  mod.startUpdates()
  options.onRegisteredSW?.('/sw.js', reg as ServiceWorkerRegistration)
  return mod
}

describe('updates (service worker outside the React app)', () => {
  it('flags a waiting version and notifies listeners', async () => {
    const { hasUpdate, subscribeUpdates, dismissUpdate } = await load(undefined)
    const listener = vi.fn()
    subscribeUpdates(listener)
    expect(hasUpdate()).toBe(false)
    options.onNeedRefresh?.()
    expect(hasUpdate()).toBe(true)
    expect(listener).toHaveBeenCalled()
    dismissUpdate()
    expect(hasUpdate()).toBe(false)
  })

  it('page never controlled (first open, left running): Actualizar reloads right away', async () => {
    swContainer.controller = null
    const { applyUpdate, isUpdating } = await load({ waiting: null })
    applyUpdate()
    expect(isUpdating()).toBe(true)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('controlled page with a waiting worker: asks it to take over, reloads once it is active', async () => {
    swContainer.controller = {}
    const { applyUpdate } = await load({ waiting: waitingWorker as unknown as ServiceWorker })
    applyUpdate()
    expect(waitingWorker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    expect(updateSW).toHaveBeenCalledWith(true)
    expect(reload).not.toHaveBeenCalled()

    waitingWorker.state = 'activated'
    waitingWorker.dispatchEvent(new Event('statechange'))
    swContainer.dispatchEvent(new Event('controllerchange'))
    expect(reload).toHaveBeenCalledTimes(1) // never twice
  })
})
