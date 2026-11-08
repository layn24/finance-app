import { expect, test } from '@playwright/test'

import { freshTotp, users } from './support'

// Own user and a clean browser: signing out revokes the session everywhere.
test.use({ storageState: { cookies: [], origins: [] } })

test('signing out asks for login again and leaves no session behind', async ({ page }) => {
  const { logout } = users()
  await page.goto('/login')
  await page.getByLabel('Correo').fill(logout.email)
  await page.getByLabel('Contraseña', { exact: true }).fill(logout.password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.getByLabel('Código de 6 dígitos').fill(await freshTotp(logout.secret))
  await page.getByLabel('Código de 6 dígitos').press('Enter')
  await expect(page.getByRole('heading', { name: /^Inicio/, level: 1 })).toBeVisible()

  await page.getByRole('link', { name: 'Más' }).click()
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page).toHaveURL(/\/login$/)

  const leftovers = await page.evaluate(() =>
    Object.keys(localStorage).filter((k) => k.startsWith('sb-') || k.startsWith('tx.')),
  )
  expect(leftovers).toEqual([])
  await page.goto('/movimientos')
  await expect(page).toHaveURL(/\/login$/)
})
