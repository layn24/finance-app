import { queryClient } from '@/lib/queryClient'
import { supabaseMock } from '@/test/supabaseMock'
import { signOutAndClear } from './signOut'

vi.mock('@/lib/supabase', async () => ({
  supabase: (await import('@/test/supabaseMock')).supabaseMock,
}))

const deleteDatabase = vi.fn()
const cacheDelete = vi.fn(async () => true)

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('indexedDB', {
    databases: async () => [{ name: 'offline-queue' }, { name: undefined }],
    deleteDatabase,
  })
  vi.stubGlobal('caches', {
    keys: async () => ['workbox-precache-v2-https://x/', 'api-data'],
    delete: cacheDelete,
  })
  localStorage.setItem('lock.lastActivity', '1')
  localStorage.setItem('passkey.credentialId', 'abc')
})

afterEach(() => vi.unstubAllGlobals())

describe('signOutAndClear', () => {
  it('revokes all sessions and wipes local data but keeps the app shell', async () => {
    queryClient.setQueryData(['accounts'], [{ id: 'a' }])
    await signOutAndClear()

    expect(supabaseMock.auth.signOut).toHaveBeenCalledWith({ scope: 'global' })
    expect(queryClient.getQueryData(['accounts'])).toBeUndefined()
    expect(deleteDatabase).toHaveBeenCalledExactlyOnceWith('offline-queue')
    expect(cacheDelete).toHaveBeenCalledExactlyOnceWith('api-data')
    expect(localStorage.getItem('lock.lastActivity')).toBeNull()
    expect(localStorage.getItem('passkey.credentialId')).toBeNull() // fingerprint unlock forgotten
  })

  it('falls back to a local sign-out when the global one fails (offline)', async () => {
    supabaseMock.auth.signOut.mockResolvedValueOnce({ error: new Error('offline') })
    await signOutAndClear()
    expect(supabaseMock.auth.signOut).toHaveBeenLastCalledWith({ scope: 'local' })
  })
})
