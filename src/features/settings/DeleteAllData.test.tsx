import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { clearQueue } from '@/features/offline/queue'
import { supabaseMock } from '@/test/supabaseMock'
import { DeleteAllData } from './DeleteAllData'

vi.mock('@/lib/supabase', async () => ({
  supabase: (await import('@/test/supabaseMock')).supabaseMock,
}))
vi.mock('@/features/offline/queue', () => ({ clearQueue: vi.fn(async () => {}) }))

// jsdom has no showModal/close: without `open` the dialog's field can't be typed into. Like a
// browser, close() fires `close` afterwards (also when closed from code).
beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open')
    setTimeout(() => this.dispatchEvent(new Event('close')))
  }
})

const button = (name: string | RegExp) => screen.getByRole('button', { name })

async function reachCode() {
  render(<DeleteAllData />)
  await userEvent.click(screen.getByRole('button', { name: 'Eliminar todos mis datos' }))
  expect(screen.getByText('¿Eliminar todos tus datos?')).toBeInTheDocument()
  expect(supabaseMock.rpc).not.toHaveBeenCalled()
  await userEvent.click(button('Continuar'))
  await userEvent.type(screen.getByLabelText('Código de 6 dígitos'), '123456')
  await userEvent.click(button('Eliminar todo'))
}

beforeEach(() => vi.clearAllMocks())

test('double confirmation, then a fresh TOTP verification, then the delete', async () => {
  await reachCode()
  expect(await screen.findByRole('status')).toHaveTextContent('Se eliminaron todos tus datos.')
  expect(supabaseMock.auth.mfa.challengeAndVerify).toHaveBeenCalledWith({
    factorId: 'factor-1',
    code: '123456',
  })
  expect(supabaseMock.rpc).toHaveBeenCalledWith('delete_all_my_data')
  // The verification must come first: it is what puts the fresh TOTP in the JWT.
  expect(supabaseMock.auth.mfa.challengeAndVerify.mock.invocationCallOrder[0]).toBeLessThan(
    supabaseMock.rpc.mock.invocationCallOrder[0] ?? 0,
  )
  expect(clearQueue).toHaveBeenCalled()
  // The dialog closes on success, and its `close` event doesn't wipe the message.
  expect(screen.queryByLabelText('Código de 6 dígitos')).not.toBeInTheDocument()
  await new Promise((r) => setTimeout(r, 10))
  expect(screen.getByRole('status')).toHaveTextContent('Se eliminaron todos tus datos.')
})

test('a wrong code deletes nothing', async () => {
  supabaseMock.auth.mfa.challengeAndVerify.mockResolvedValueOnce({
    data: {},
    error: { status: 422, code: 'mfa_verification_failed' },
  })
  await reachCode()
  expect(await screen.findByText('Código incorrecto o vencido.')).toBeInTheDocument()
  expect(supabaseMock.rpc).not.toHaveBeenCalled()
  expect(clearQueue).not.toHaveBeenCalled()
})

test('a server error keeps the local queue and says nothing was deleted', async () => {
  supabaseMock.rpc.mockResolvedValueOnce({ data: null, error: { code: '42501' } } as never)
  await reachCode()
  expect(await screen.findByText(/Tus datos siguen intactos/)).toBeInTheDocument()
  expect(clearQueue).not.toHaveBeenCalled()
})

test('cancelling the first confirmation never asks for the code', async () => {
  render(<DeleteAllData />)
  await userEvent.click(screen.getByRole('button', { name: 'Eliminar todos mis datos' }))
  await userEvent.click(button('Cancelar'))
  expect(screen.queryByLabelText('Código de 6 dígitos')).not.toBeInTheDocument()
  expect(supabaseMock.auth.mfa.challengeAndVerify).not.toHaveBeenCalled()
})
