# Progreso del proyecto

> Claude Code lee este archivo al iniciar cada sesión y lo actualiza al terminar tareas. Ver reglas en `CLAUDE.md` → "Continuidad entre sesiones".
> No escribir aquí secretos, keys, contraseñas ni datos financieros reales.

**Última actualización:** 2026-11-07
**Fase actual:** Fase 2 — Base de datos y RLS
**Estado:** 🟢 Completa en local; pendiente: commit, CI verde y aplicar migración al proyecto Supabase en la nube

## Siguiente paso

1. Commit + push de la Fase 2 y confirmar que el job `db` del CI pasa.
2. Aplicar la migración al proyecto en la nube: `supabase link --project-ref <ref>` y `supabase db push` (pide la contraseña de la BD; la ejecuta el usuario). Luego revisar el Security Advisor.
3. Después: "Ejecuta la Fase 3" (autenticación + MFA).

## Fase 0 — checklist

- [x] Repositorio GitHub `layn24/finance-app` — **público** desde 2026-11-06 (decisión del usuario); CI verde en 7b644db y 3da978d
- [x] Proyecto Supabase creado (ref en `vercel.json` → CSP) — URL y anon key solo en `.env.local` y Vercel
- [x] Proyecto Vercel: `finance-app-tau-lac.vercel.app` (env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `ENABLE_EXPERIMENTAL_COREPACK=1`)
- [x] Node (v24 instalado; CI usa 22) y pnpm (vía `corepack pnpm`, v12)
- [x] Supabase CLI 3.0.0 (scoop) y Docker Desktop (`%LOCALAPPDATA%\Programs\DockerDesktop`, hay que abrirlo antes de `supabase start`)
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

## Fase 2 — criterios de aceptación

- [x] `0001_init.sql` aplicada en local (Postgres 17) con `supabase start` / `db reset`
- [x] RLS habilitado + forzado en todas las tablas; políticas por operación con aal2
- [x] pgTAP (`supabase/tests/database/`, 121 tests): B no lee/actualiza/borra/trunca/referencia datos de A; aal1 no ve nada; `anon` recibe 42501 en todo. Verificado con mutaciones (política permisiva, TRUNCATE, FK simple → fallan)
- [x] `src/types/database.ts` generado; CI comprueba que esté al día
- [ ] Migración aplicada en el proyecto de la nube

## Hecho en Fase 2

- `supabase/config.toml`: signups off, contraseña ≥ 12 (mayús/minús/dígitos), MFA TOTP on, URLs de Vite, analytics off
- Migración corregida: FK compuestas `(user_id, x_id)` en todas las referencias; `TRUNCATE/REFERENCES/TRIGGER` revocados a `authenticated`; default privileges sin `anon`; `email_ingest_log.user_id` con default; `no action` en vez de `restrict` (para borrar usuario en cascada)
- CI: job `db` (supabase/setup-cli v3.0.1 por SHA, CLI 3.0.0): `db start`, `test db`, diff de tipos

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
- **FK compuestas:** las FK no pasan por RLS; con `(user_id, x_id) → (user_id, id)` una fila no puede apuntar a datos de otro usuario (ni sondear si un id existe). `on delete set null (col)` requiere PG15+.
- **TRUNCATE** ignora RLS y Supabase lo concede por defecto → se revoca.
- **Memoria de Claude Code:** memoria automática integrada + este archivo. Sin plugins de terceros.

## Problemas abiertos

- (ninguno)

## Historial

- 2026-11-06 — Plan, seguridad, esquema SQL, esqueleto de Apps Script, mockups y configuración de Playwright MCP creados.
- 2026-11-06 — Fase 1 ✅: esqueleto, PWA, headers y CI; desplegado en Vercel (fix: patrón `source` inválido en vercel.json).
