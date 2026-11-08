import { expect, test as setup } from '@playwright/test'

import { freshTotp, STORAGE_FILE, users } from './support'

setup('login with password + TOTP (Android viewport)', async ({ page }) => {
  const { main } = users()
  await page.goto('/')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByLabel('Correo').fill(main.email)
  await page.getByLabel('Contraseña', { exact: true }).fill(main.password)
  await page.getByRole('button', { name: 'Entrar' }).click()

  await expect(page.getByRole('heading', { name: 'Verificación en dos pasos' })).toBeVisible()
  await page.getByLabel('Código de 6 dígitos').fill(await freshTotp(main.secret))
  await page.getByLabel('Código de 6 dígitos').press('Enter')

  await expect(page.getByRole('heading', { name: /^Inicio/, level: 1 })).toBeVisible()
  await page.context().storageState({ path: STORAGE_FILE })
})
