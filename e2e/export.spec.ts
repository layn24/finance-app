import { readFile } from 'node:fs/promises'

import { expect, test, type Download, type Page } from '@playwright/test'

const AMOUNT = '2 345' // distinctive, so the row can be found among other tests' movements

async function save(
  page: Page,
  click: () => Promise<void>,
): Promise<{ name: string; text: string }> {
  const [download] = await Promise.all([page.waitForEvent('download'), click()])
  const path = await (download as Download).path()
  return { name: download.suggestedFilename(), text: await readFile(path, 'utf8') }
}

test('exports everything (JSON + CSV) from Ajustes and the month CSV from Resumen', async ({
  page,
}) => {
  await page.goto('/nuevo')
  await page.getByLabel('Monto en CRC').fill(AMOUNT)
  await page.getByRole('radio', { name: 'Combustible' }).click()
  await page.getByRole('button', { name: 'Guardar' }).first().click()
  await expect(page).toHaveURL(/\/movimientos$/)

  await page.goto('/ajustes')
  const today = await page.evaluate(() =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Costa_Rica' }).format(new Date()),
  )

  // Full JSON: every user table, amounts in minor units, never the server-only counter.
  const json = await save(page, () => page.getByRole('button', { name: 'Todo (JSON)' }).click())
  expect(json.name).toBe(`finanzas-${today}.json`)
  const data = JSON.parse(json.text) as {
    app: string
    format: number
    tables: Record<string, Record<string, unknown>[]>
  }
  expect(data.app).toBe('finanzas-pwa')
  expect(data.format).toBe(1)
  expect(Object.keys(data.tables).sort()).toEqual(
    [
      'accounts',
      'budgets',
      'categories',
      'email_ingest_log',
      'exchange_rates',
      'loan_payments',
      'loans',
      'merchant_rules',
      'profiles',
      'recurring_transactions',
      'savings_goals',
      'savings_movements',
      'transactions',
    ].sort(),
  )
  expect(data.tables.transactions?.some((t) => t.amount_minor === 234_500)).toBe(true)
  await expect(page.getByRole('status')).toHaveText(/Archivo generado/)

  // All movements as CSV: BOM for Excel, quoted cells, expense negative.
  const all = await save(page, () =>
    page.getByRole('button', { name: 'Movimientos (CSV)' }).click(),
  )
  expect(all.name).toBe(`movimientos-${today}.csv`)
  expect(all.text.startsWith('\uFEFF"Fecha","Tipo"')).toBe(true)
  expect(all.text).toMatch(/"Gasto","-2345\.00","CRC"/)

  // Month CSV from Resumen (paged past 1000 rows; here just the same row).
  await page.goto('/resumen')
  const month = await save(page, () => page.getByRole('button', { name: 'CSV' }).click())
  expect(month.name).toBe(`movimientos-${today.slice(0, 7)}.csv`)
  expect(month.text).toMatch(/"Gasto","-2345\.00","CRC"/)
})
