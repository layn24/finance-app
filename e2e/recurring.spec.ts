import { expect, test, type Page } from '@playwright/test'

const crDay = (d: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Costa_Rica' }).format(d)

async function newRecurring(
  page: Page,
  opts: { merchant: string; amount: string; start?: string; auto?: boolean },
) {
  await page.goto('/ajustes')
  await page.getByRole('link', { name: 'Recurrentes', exact: true }).click()
  await page.getByRole('link', { name: 'Nuevo', exact: true }).click()
  await page.getByLabel('Monto (₡)').fill(opts.amount)
  await page.getByLabel('Cuenta').selectOption({ label: 'Cuenta E2E (CRC)' })
  await page.getByLabel('Categoría').selectOption({ label: 'Servicios' })
  await page.getByLabel('Descripción (opcional)').fill(opts.merchant)
  if (opts.start) await page.getByLabel('Primera fecha').fill(opts.start)
  if (opts.auto) await page.getByLabel('Registrar automáticamente').check()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).toHaveURL(/\/ajustes\/recurrentes$/)
}

test('recurring: asks to confirm when not automatic, catches up automatic ones, pause and delete', async ({
  page,
}) => {
  const run = Date.now().toString(36)

  // Not automatic, starting today: lands in Por revisar under its own section.
  const internet = `Internet E2E ${run}`
  await newRecurring(page, { merchant: internet, amount: '15 000' })
  const row = page.getByRole('link').filter({ hasText: internet })
  await expect(row).toContainText('Cada mes')
  await expect(row).toContainText('Te pide confirmar')

  await page.goto('/revisar')
  const section = page.getByRole('region', { name: /Recurrentes por confirmar/ })
  const card = section.locator('[data-slot="card"]').filter({ hasText: internet })
  await expect(card).toBeVisible()
  await card.getByRole('button', { name: 'Confirmar' }).click()
  await expect(page.getByText(internet)).toHaveCount(0)

  // Automatic, started two months ago: three confirmed movements at once.
  const rent = `Alquiler E2E ${run}`
  const start = new Date()
  start.setUTCMonth(start.getUTCMonth() - 2)
  await newRecurring(page, { merchant: rent, amount: '250 000', start: crDay(start), auto: true })
  await page.goto('/movimientos')
  await expect(page.getByRole('link').filter({ hasText: rent })).toHaveCount(3)
  await expect(page.getByRole('link').filter({ hasText: rent }).first()).not.toContainText(
    /por revisar/i,
  )

  // Pause, then delete: the movements already created stay.
  await page.goto('/ajustes/recurrentes')
  await page.getByRole('link').filter({ hasText: rent }).click()
  await page.getByLabel('Activo').uncheck()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('link').filter({ hasText: rent })).toContainText('En pausa')

  await page.getByRole('link').filter({ hasText: rent }).click()
  await page.getByRole('button', { name: 'Eliminar recurrente' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click()
  await expect(page).toHaveURL(/\/ajustes\/recurrentes$/)
  await expect(page.getByRole('link').filter({ hasText: rent })).toHaveCount(0)
  await page.goto('/movimientos')
  await expect(page.getByRole('link').filter({ hasText: rent })).toHaveCount(3)
})

test('"Hacer recurrente" from a movement starts prefilled', async ({ page }) => {
  await page.goto('/nuevo')
  await page.getByLabel('Monto en CRC').fill('7 800')
  await page.getByRole('radio', { name: 'Combustible' }).click()
  await page.getByRole('button', { name: 'Guardar' }).first().click()
  await expect(page).toHaveURL(/\/movimientos$/)

  await page
    .getByRole('link')
    .filter({ hasText: /7\s?800/ })
    .first()
    .click()
  await page.getByRole('link', { name: 'Hacer recurrente' }).click()
  await expect(page.getByRole('heading', { name: 'Nuevo recurrente' })).toBeVisible()
  await expect(page.getByLabel('Monto (₡)')).toHaveValue('7800')
  await expect(page.getByLabel('Categoría')).toHaveValue(/.+/)
  await expect(page.getByRole('radio', { name: 'Gasto' })).toHaveAttribute('aria-checked', 'true')
})
