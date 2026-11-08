/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * `pnpm preview` serves the same security headers as vercel.json, adapted to http://localhost
 * (local Supabase, no HSTS / upgrade-insecure-requests), so CSP problems show up before deploying.
 */
function previewHeaders(): Record<string, string> {
  const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as {
    headers: { source: string; headers: { key: string; value: string }[] }[]
  }
  const global = vercel.headers.find((h) => h.source === '/(.*)')?.headers ?? []
  return Object.fromEntries(
    global
      .filter((h) => h.key !== 'Strict-Transport-Security')
      .map((h) => [
        h.key,
        h.key === 'Content-Security-Policy'
          ? h.value
              .replace(/https:\/\/[a-z0-9]+\.supabase\.co/, 'http://127.0.0.1:54321')
              .replace(/wss:\/\/[a-z0-9]+\.supabase\.co/, 'ws://127.0.0.1:54321')
              .replace(/;\s*upgrade-insecure-requests/, '')
          : h.value,
      ]),
  )
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      // Registration happens from our own bundle (virtual:pwa-register/react): no inline script, CSP-safe.
      injectRegister: false,
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png', 'robots.txt'],
      manifest: {
        id: '/',
        name: 'Finanzas Personales',
        short_name: 'Finanzas',
        description: 'Gastos, ingresos, presupuestos, ahorros y préstamos.',
        lang: 'es-CR',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f3f4f2',
        theme_color: '#f3f4f2',
        categories: ['finance', 'productivity'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // App shell only. Supabase API responses are NEVER cached (docs/SEGURIDAD.md §3).
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [],
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    sourcemap: false,
  },
  preview: {
    headers: previewHeaders(),
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'integraciones/**/*.test.ts'],
    css: false,
  },
})
