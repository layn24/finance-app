import { expect, test } from '@playwright/test'

import { freshTotp, users } from './support'

// Own user and a clean browser: this test deletes everything that user has.
test.use({ storageState: { cookies: [], origins: [] } })

test('"Eliminar todos mis datos" needs two confirmations and a fresh code; access stays', async ({
  page,
}) => {
  test.setTimeout(90_000) // the second code may need the next 30 s TOTP window
  const { wipe } = users()
  await page.goto('/login')
  await page.getByLabel('Correo').fill(wipe.email)
  await page.getByLabel('Contraseña', { exact: true }).fill(wipe.password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.getByLabel('Código de 6 dígitos').fill(await freshTotp(wipe.secret))
  await page.getByLabel('Código de 6 dígitos').press('Enter')
  await expect(page.getByRole('heading', { name: /^Inicio/, level: 1 })).toBeVisible()

  await page.goto('/ajustes/cuentas')
  await expect(page.getByText('Cuenta E2E')).toBeVisible()

  await page.goto('/ajustes')
  await page.getByRole('button', { name: 'Eliminar todos mis datos' }).click()
  await expect(page.getByRole('dialog', { name: '¿Eliminar todos tus datos?' })).toBeVisible()
  await page.getByRole('button', { name: 'Continuar' }).click()

  const dialog = page.getByRole('dialog', { name: 'Confirma con tu código' })
  // A wrong code deletes nothing.
  await dialog.getByLabel('Código de 6 dígitos').fill('000000')
  await dialog.getByRole('button', { name: 'Eliminar todo' }).click()
  await expect(dialog.getByRole('alert')).toBeVisible()

  await dialog.getByLabel('Código de 6 dígitos').fill(await freshTotp(wipe.secret))
  await dialog.getByRole('button', { name: 'Eliminar todo' }).click()
  await expect(page.getByRole('status')).toHaveText('Se eliminaron todos tus datos.')
  await expect(dialog).toBeHidden()

  // Same session, no data: no accounts, no categories.
  await page.goto('/ajustes/cuentas')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await expect(page.getByText('Cuenta E2E')).toHaveCount(0)
  await page.goto('/ajustes/categorias')
  await page.waitForLoadState('networkidle')
  await expect(page.getByText('Combustible')).toHaveCount(0)
  await expect(page).toHaveURL(/\/ajustes\/categorias$/)
})
