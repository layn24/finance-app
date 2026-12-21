import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/** Main screens of the app (static routes; no ids needed). */
const ROUTES = [
  '/',
  '/movimientos',
  '/nuevo',
  '/presupuesto',
  '/ahorros',
  '/prestamos',
  '/resumen',
  '/revisar',
  '/mas',
  '/ajustes',
  '/ajustes/cuentas',
  '/ajustes/categorias',
  '/ajustes/recurrentes',
  '/ajustes/recurrentes/nuevo',
  '/ajustes/reglas',
  '/ajustes/gmail',
]

async function open(page: Page, path: string) {
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  // Let data load (skeletons/spinners) before inspecting the screen.
  await page.waitForLoadState('networkidle')
}

test('registers an expense in 4 taps and it shows up in Movimientos', async ({ page }) => {
  await open(page, '/')
  await page.getByRole('link', { name: 'Nuevo movimiento' }).click() // 1
  await page.getByLabel('Monto en CRC').fill('1 500') // 2
  // The most used categories come first; a new user sees the usual order.
  await page.getByRole('radio', { name: 'Combustible' }).click() // 3
  await page.getByRole('button', { name: 'Guardar' }).first().click() // 4

  await expect(page).toHaveURL(/\/movimientos$/)
  await expect(page.getByText(/₡1\s?500(?!\d)/).first()).toBeVisible()
})

test('offline: a new expense waits on the device and is sent when the signal returns', async ({
  page,
  context,
}) => {
  // Load accounts and categories while online (kept in memory only, never on disk).
  await open(page, '/nuevo')
  await page.getByRole('link', { name: /^Inicio/ }).click()
  await expect(page.getByRole('heading', { name: /^Inicio/, level: 1 })).toBeVisible()
  // Wait until the month's billete has loaded before cutting the signal.
  await expect(page.getByRole('region', { name: /(Balance|Presupuesto) del mes/ })).toBeVisible()

  await context.setOffline(true)
  await expect(page.getByText('Sin conexión.')).toBeVisible()
  await page.getByRole('link', { name: 'Nuevo movimiento' }).click()
  await page.getByLabel('Monto en CRC').fill('2 750')
  // A category outside the first six: one more tap to show them all.
  await page.getByRole('button', { name: /Ver todas las categorías/ }).click()
  await page.getByRole('radio', { name: 'Supermercado' }).click()
  await page.getByLabel(/Comercio/).fill('SODA SIN SENAL')
  await page.getByRole('button', { name: 'Guardar' }).first().click()

  await expect(page).toHaveURL(/\/movimientos$/)
  await expect(page.getByText('Por enviar (1)')).toBeVisible()

  await context.setOffline(false)
  await expect(page.getByText('Por enviar (1)')).toBeHidden({ timeout: 15_000 })
  await expect(page.getByText('SODA SIN SENAL')).toBeVisible()
  await page.reload()
  await expect(page.getByText('SODA SIN SENAL')).toHaveCount(1) // sent once, no duplicate
})

test('tablet and desktop widths (768, 1280, 1920): no horizontal scroll', async ({ page }) => {
  test.setTimeout(90_000) // every route × 3 widths, each waiting for its data
  const problems: string[] = []
  for (const width of [768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    for (const path of ROUTES) {
      await open(page, path)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      if (overflow > 0) problems.push(`${width}px ${path}: horizontal scroll (${overflow}px)`)
    }
  }
  expect(problems).toEqual([])
})

test('bulk delete: select two movements and delete them', async ({ page }) => {
  for (const name of ['BORRAR UNO', 'BORRAR DOS']) {
    await open(page, '/nuevo')
    await page.getByLabel('Monto en CRC').fill('100')
    await page.getByRole('radio', { name: 'Combustible' }).click()
    await page.getByLabel(/Comercio/).fill(name)
    await page.getByRole('button', { name: 'Guardar' }).first().click()
    await expect(page).toHaveURL(/\/movimientos$/)
  }
  await page.getByRole('button', { name: 'Seleccionar' }).click()
  await page.getByRole('checkbox', { name: /BORRAR UNO/ }).click()
  await page.getByRole('checkbox', { name: /BORRAR DOS/ }).click()
  await page.getByRole('toolbar').getByRole('button', { name: 'Eliminar' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click()
  await expect(page.getByText('BORRAR UNO')).toBeHidden()
  await expect(page.getByText('BORRAR DOS')).toBeHidden()
})

for (const scheme of ['light', 'dark'] as const) {
  test(`accessibility (axe, WCAG 2.1 AA), touch targets and overflow — ${scheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme })
    const problems: string[] = []
    for (const path of ROUTES) {
      await open(page, path)
      const dark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
      expect(dark).toBe(scheme === 'dark')

      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      for (const v of violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'))
        problems.push(`${path}: ${v.id} — ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)

      // Interactive elements ≥ 44 px.
      const small = await page.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLElement>(
            'a, button, input, select, textarea, summary, [role="radio"]',
          ),
        ]
          .filter((el) => {
            const r = el.getBoundingClientRect()
            if (r.width === 0 || r.height === 0) return false
            // Links inside running text (a sentence) are exempt (WCAG 2.5.8).
            const inSentence = [...(el.parentElement?.childNodes ?? [])].some(
              (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '',
            )
            if (el.tagName === 'A' && (el.closest('p') || inSentence)) return false
            if (el.matches('input[type="checkbox"], input[type="radio"]')) return false
            return r.height < 44 || r.width < 44
          })
          .map((el) => {
            const r = el.getBoundingClientRect()
            const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)
            return `${el.tagName.toLowerCase()} "${name}" ${Math.round(r.width)}×${Math.round(r.height)}`
          }),
      )
      for (const s of small) problems.push(`${path}: target < 44px — ${s}`)

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      if (overflow > 0) problems.push(`${path}: horizontal scroll (${overflow}px)`)
    }
    expect(problems).toEqual([])
  })
}
