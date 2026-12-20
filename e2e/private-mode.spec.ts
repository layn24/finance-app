import { expect, test } from '@playwright/test'

// Amounts with digits, as formatMoney renders them (₡1 500, $12,00…).
const AMOUNT = /[₡$]\s?\d/

test('modo privado: amounts hidden everywhere, the eye shows them, Ajustes turns it off', async ({
  page,
}) => {
  await page.goto('/nuevo')
  await page.getByLabel('Monto en CRC').fill('3 210')
  await page.getByRole('radio', { name: 'Combustible' }).click()
  await page.getByRole('button', { name: 'Guardar' }).first().click()
  await expect(page).toHaveURL(/\/movimientos$/)
  await expect(page.getByText(/₡3\s?210/).first()).toBeVisible()

  await page.goto('/ajustes')
  const toggle = page.getByRole('switch', { name: 'Ocultar montos' })
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')

  // No figures on the screens with money; the mask instead.
  for (const path of ['/', '/movimientos', '/presupuesto', '/ahorros', '/prestamos', '/resumen']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    await expect(page.locator('main')).not.toContainText(AMOUNT)
  }
  await page.goto('/movimientos')
  await expect(page.getByText('₡\u00a0••••').first()).toBeVisible()

  // One tap shows them (same screen, no reload); another hides them again.
  await page.getByRole('button', { name: 'Mostrar montos' }).click()
  await expect(page.getByText(/₡3\s?210/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Ocultar montos' }).click()
  await expect(page.locator('main')).not.toContainText(AMOUNT)

  // The preference survives a reload (device setting); a reveal does not.
  await page.getByRole('button', { name: 'Mostrar montos' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Mostrar montos' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText(AMOUNT)

  await page.goto('/ajustes')
  await page.getByRole('switch', { name: 'Ocultar montos' }).click()
  await page.goto('/movimientos')
  await expect(page.getByText(/₡3\s?210/).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mostrar montos' })).toHaveCount(0)
})
