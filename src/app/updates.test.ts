import { applyUpdate, dismissUpdate, hasUpdate, startUpdates, subscribeUpdates } from './updates'

const updateSW = vi.fn(() => Promise.resolve())
let options: { onNeedRefresh?: () => void } = {}
vi.mock('virtual:pwa-register', () => ({
  registerSW: (o: { onNeedRefresh?: () => void }) => {
    options = o
    return updateSW
  },
}))

describe('updates (service worker outside the React app)', () => {
  it('flags a waiting version, notifies listeners and applies it', () => {
    Object.defineProperty(navigator, 'serviceWorker', { value: {}, configurable: true })
    startUpdates()
    const listener = vi.fn()
    const unsubscribe = subscribeUpdates(listener)
    expect(hasUpdate()).toBe(false)

    options.onNeedRefresh?.()
    expect(hasUpdate()).toBe(true)
    expect(listener).toHaveBeenCalledTimes(1)

    applyUpdate()
    expect(updateSW).toHaveBeenCalledWith(true)

    dismissUpdate()
    expect(hasUpdate()).toBe(false)
    unsubscribe()
  })
})
