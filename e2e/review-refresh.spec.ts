import { expect, test } from '@playwright/test'

import { localEnv, users } from './support'

/** Inserts a Gmail-style import waiting for review, without category (local stack only). */
async function seedPendingImport(merchant: string): Promise<void> {
  const env = localEnv()
  const admin = {
    'Content-Type': 'application/json',
    apikey: env.SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SERVICE_ROLE_KEY}`,
  }
  const { email } = users().main
  const list = (await (
    await fetch(`${env.API_URL}/auth/v1/admin/users?per_page=1000`, { headers: admin })
  ).json()) as { users: { id: string; email: string }[] }
  const userId = list.users.find((u) => u.email === email)?.id
  if (!userId) throw new Error('main test user not found')
  const accounts = (await (
    await fetch(`${env.API_URL}/rest/v1/accounts?select=id&user_id=eq.${userId}&limit=1`, {
      headers: admin,
    })
  ).json()) as { id: string }[]
  const res = await fetch(`${env.API_URL}/rest/v1/transactions`, {
    method: 'POST',
    headers: admin,
    body: JSON.stringify({
      user_id: userId,
      account_id: accounts[0]?.id,
      kind: 'expense',
      amount_minor: 456_700,
      currency: 'CRC',
      occurred_at: new Date().toISOString(),
      merchant,
      source: 'email',
      status: 'pending_review',
    }),
  })
  if (!res.ok) throw new Error(`seed failed: ${res.status} ${await res.text()}`)
}

test('choosing the category of an import refreshes Por revisar and Inicio without reloading', async ({
  page,
}) => {
  const merchant = `Pendiente E2E ${Date.now().toString(36)}`
  await seedPendingImport(merchant)

  // Load Inicio first so its "Últimos movimientos" is cached, then move around in-app only.
  await page.goto('/')
  await expect(page.getByText(merchant).first()).toBeVisible()
  await page.goto('/revisar')
  const item = page.locator('[data-slot="card"]').filter({ hasText: merchant })
  await expect(item).toBeVisible()
  await item.getByRole('link', { name: 'Completar' }).click()

  await page.getByRole('radio', { name: 'Combustible' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).first().click()

  // Back on Por revisar (client-side navigation, same cache): the import is gone at once.
  await expect(page).toHaveURL(/\/revisar$/)
  await expect(page.getByText(merchant)).toHaveCount(0)

  // Inicio shows it confirmed, with its category, without a "Por revisar" mark.
  await page.getByRole('link', { name: 'Inicio', exact: true }).first().click()
  const row = page.getByRole('link').filter({ hasText: merchant })
  await expect(row).toContainText('Combustible')
  await expect(row).not.toContainText(/por revisar/i)
})
