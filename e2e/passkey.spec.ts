import { expect, test } from '@playwright/test'

import { freshTotp, users } from './support'

// Own user and a clean browser. WebAuthn does not accept an IP address as the relying party,
// so this test uses http://localhost (a secure context, like the real https domain).
test.use({ storageState: { cookies: [], origins: [] }, baseURL: 'http://localhost:4173' })

test('fingerprint unlock: activate in Ajustes, unlock with it, the code still works, remove it', async ({
  page,
}) => {
  test.setTimeout(90_000)
  // Chrome's virtual authenticator stands in for the phone's fingerprint reader.
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })

  const { passkey } = users()
  await page.goto('/login')
  await page.getByLabel('Correo').fill(passkey.email)
  await page.getByLabel('Contraseña', { exact: true }).fill(passkey.password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.getByLabel('Código de 6 dígitos').fill(await freshTotp(passkey.secret))
  await page.getByLabel('Código de 6 dígitos').press('Enter')
  await expect(page.getByRole('heading', { name: /^Inicio/, level: 1 })).toBeVisible()

  // Activate.
  await page.goto('/ajustes')
  await page.getByRole('button', { name: 'Activar huella' }).click()
  await expect(page.getByText('Huella activada.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Quitar huella' })).toBeVisible()

  // Lock and unlock with the fingerprint (verified by the phone); the session keeps working.
  await page.getByRole('button', { name: 'Bloquear ahora' }).click()
  await expect(page.getByRole('heading', { name: 'App bloqueada' })).toBeVisible()
  await page.getByRole('button', { name: 'Desbloquear con huella' }).click()
  await expect(page.getByRole('heading', { name: /^Ajustes/, level: 1 })).toBeVisible()
  await page.goto('/ajustes/cuentas')
  await expect(page.getByText('Cuenta E2E')).toBeVisible()

  // A reload while locked still offers it, and the code keeps working as the alternative.
  await page.goto('/ajustes')
  await page.getByRole('button', { name: 'Bloquear ahora' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Desbloquear con huella' })).toBeVisible()
  await page.getByLabel('Código de 6 dígitos').fill(await freshTotp(passkey.secret))
  await page.getByLabel('Código de 6 dígitos').press('Enter')
  await expect(page.getByRole('heading', { name: /^Ajustes/, level: 1 })).toBeVisible()

  // Remove: the lock screen goes back to the code only.
  await page.getByRole('button', { name: 'Quitar huella' }).click()
  await expect(page.getByRole('button', { name: 'Activar huella' })).toBeVisible()
  await page.getByRole('button', { name: 'Bloquear ahora' }).click()
  await expect(page.getByLabel('Código de 6 dígitos')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Desbloquear con huella' })).toHaveCount(0)
})
