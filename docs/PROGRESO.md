# Progreso del proyecto

> Claude Code lee este archivo al iniciar cada sesión y lo actualiza al terminar tareas. Ver reglas en `CLAUDE.md` → "Continuidad entre sesiones".
> No escribir aquí secretos, keys, contraseñas ni datos financieros reales.

**Última actualización:** 2026-11-06
**Fase actual:** Fase 2 — Base de datos y RLS
**Estado:** 🟡 Por iniciar (Fase 1 ✅ cerrada y desplegada)

## Siguiente paso

1. Supabase CLI y Docker Desktop: el usuario los instaló, pero no aparecen en este equipo (ni en PATH, ni en winget, ni en Program Files). Verificar con `supabase --version` y `docker info`.
2. Luego: "Ejecuta la Fase 2".

## Fase 0 — checklist

- [x] Repositorio GitHub `layn24/finance-app` — **público** desde 2026-11-06 (decisión del usuario); CI verde en 7b644db y 3da978d
- [x] Proyecto Supabase creado (ref en `vercel.json` → CSP) — URL y anon key solo en `.env.local` y Vercel
- [x] Proyecto Vercel: `finance-app-tau-lac.vercel.app` (env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `ENABLE_EXPERIMENTAL_COREPACK=1`)
- [x] Node (v24 instalado; CI usa 22) y pnpm (vía `corepack pnpm`, v12)
- [ ] Supabase CLI y Docker instalados (necesarios para Fase 2) — no detectados
- [x] Google Chrome instalado; Playwright MCP funciona

## Fase 1 — criterios de aceptación

- [x] `pnpm build` sin errores (también lint, format:check, typecheck y 21 tests)
- [x] Instalable: `Page.getInstallabilityErrors` vacío en Edge (Lighthouse ya no tiene categoría PWA); SW registrado; la app abre sin conexión
- [x] Headers CSP/HSTS visibles en https://finance-app-tau-lac.vercel.app (commit 7b644db); en producción: SW registrado, instalable, sin errores de consola/CSP, rutas directas (`/movimientos`) responden 200

## Hecho en Fase 1

- Vite 8 + React 19 + TS 6.0 strict, Tailwind v4 (tokens de tema claro/oscuro en `src/index.css`), shadcn/ui (`components.json`, Button, Card)
- `AppLayout` adaptable: `BottomNav` < 1024 px con botón (+), `SideNav` ≥ 1024 px; rutas placeholder para todas las pantallas
- vite-plugin-pwa (`registerType: 'prompt'`, aviso de nueva versión, sin runtime caching de Supabase), iconos generados desde `public/favicon.svg` (`pnpm icons`)
- `vercel.json` con headers de SEGURIDAD §5 + `X-Robots-Tag`; `robots.txt` y meta noindex
- CI (`.github/workflows/ci.yml`): lint, format, typecheck, test, build, grep de `service_role` en `dist/`, `pnpm audit`, gitleaks; acciones fijadas por SHA. Dependabot (npm + actions)
- `src/lib/money.ts` (formato es-CR, parseo a unidad mínima sin floats), `src/lib/dates.ts` (America/Costa_Rica), selector de tema en Ajustes

## Decisiones tomadas

- **Hosting:** Vercel Hobby (uso personal no comercial). Netlify descartado por el tope de 300 créditos/mes que pausa el sitio.
- **Backend:** Supabase Free con keep-alive diario y backup cifrado semanal (Free pausa tras 7 días sin actividad y no tiene backups).
- **Gmail:** Google Apps Script en la cuenta propia en vez de OAuth/Gmail API (scopes restringidos: verificación + CASA, o tokens que vencen cada 7 días en modo prueba). Solo se envían campos extraídos, firmados con HMAC.
- **Seguridad:** RLS forzado en todas las tablas + MFA obligatorio (aal2); signups desactivados.
- **Montos:** enteros en unidad mínima (céntimos), CRC y USD. Parseo: 1–2 dígitos tras el último separador = decimales; grupos de 3 = miles.
- **TypeScript 6.0** (no 7): typescript-eslint aún no soporta TS 7.
- **Fuente:** Inter autoalojada (`@fontsource-variable/inter`), solo subconjuntos latin + latin-ext (₡ está en latin-ext) para no precachear 600 KB.
- **Tema oscuro:** clase `.dark` aplicada desde el bundle (sin script inline, por CSP `script-src 'self'`).
- **Dependencias fuera del stack (justificar en PR):** `@fontsource-variable/inter` (fuente autoalojada), `@vite-pwa/assets-generator` (dev, genera iconos), `prettier`, `eslint-config-prettier`, `jsdom`, `@testing-library/*`, `tw-animate-css` (requerido por shadcn).
- **vercel.json:** los `source` no admiten grupos de captura anidados; validar patrones nuevos con `path-to-regexp@6`.
- **Git:** finales de línea LF (`.gitattributes`); identidad local `Layn Hodgson` con correo noreply de GitHub.
- **Prettier** no toca `*.md`, `.claude/`, `setup/` (para no reformatear documentos).
- **Repo público:** no hay secretos en el código (la seguridad depende de RLS + MFA, no de ocultar el código). Consecuencias: nunca subir correos reales ni datos de prueba reales; en la Fase 11 los backups NO pueden ir como artifacts de Actions (en repos públicos cualquiera puede descargarlos) → usar un bucket privado.
- **Memoria de Claude Code:** memoria automática integrada + este archivo. Sin plugins de terceros.

## Problemas abiertos

- (ninguno)

## Historial

- 2026-11-06 — Plan, seguridad, esquema SQL, esqueleto de Apps Script, mockups y configuración de Playwright MCP creados.
- 2026-11-06 — Fase 1 ✅: esqueleto, PWA, headers y CI; desplegado en Vercel (fix: patrón `source` inválido en vercel.json).
