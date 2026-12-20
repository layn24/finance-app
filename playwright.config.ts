import { defineConfig, devices } from '@playwright/test'

import { localEnv, STORAGE_FILE } from './e2e/support'

/**
 * E2E in an Android viewport (Pixel 7) against the production build (`vite preview`, same
 * security headers as Vercel) and the LOCAL Supabase stack. Never against production.
 */
const env = localEnv()
const CI = Boolean(process.env.CI)
const PORT = 4173
const android = {
  ...devices['Pixel 7'],
  locale: 'es-CR',
  timezoneId: 'America/Costa_Rica',
  // Locally reuse the installed Chrome; CI installs Playwright's Chromium. Without Chrome
  // (it needs admin rights on Windows), set E2E_BUNDLED_CHROMIUM=1 after
  // `pnpm exec playwright install chromium`.
  ...(CI || process.env.E2E_BUNDLED_CHROMIUM ? {} : { channel: 'chrome' }),
}

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  fullyParallel: false,
  retries: CI ? 1 : 0,
  reporter: CI ? [['github'], ['list']] : 'list',
  globalSetup: './e2e/global-setup.ts',
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'login', testMatch: /auth\.setup\.ts/, use: android },
    {
      name: 'android',
      dependencies: ['login'],
      testMatch: /\.spec\.ts$/,
      use: { ...android, storageState: STORAGE_FILE },
    },
  ],
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !CI,
    timeout: 240_000,
    env: { VITE_SUPABASE_URL: env.API_URL, VITE_SUPABASE_ANON_KEY: env.ANON_KEY },
  },
})
