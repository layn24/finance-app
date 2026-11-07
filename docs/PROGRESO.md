# Progreso del proyecto

> Claude Code lee este archivo al iniciar cada sesión y lo actualiza al terminar tareas. Ver reglas en `CLAUDE.md` → "Continuidad entre sesiones".
> No escribir aquí secretos, keys, contraseñas ni datos financieros reales.

**Última actualización:** 2026-11-06
**Fase actual:** Fase 1 — Esqueleto del proyecto
**Estado:** 🟢 Código terminado y verificado en local · 🟡 falta verificar en el deploy de Vercel (depende de Fase 0)

## Siguiente paso

1. Confirmar CI verde en GitHub y headers CSP/HSTS en https://finance-app-tau-lac.vercel.app (`curl -I`).
2. Instalar Supabase CLI y Docker Desktop.
3. Luego: "Ejecuta la Fase 2".

## Fase 0 — checklist

- [x] Repositorio GitHub `layn24/finance-app` (confirmar: privado, secret scanning, push protection, Dependabot)
- [x] Proyecto Supabase creado (ref en `vercel.json` → CSP) — URL y anon key solo en `.env.local` y Vercel
- [x] Proyecto Vercel: `finance-app-tau-lac.vercel.app` (env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `ENABLE_EXPERIMENTAL_COREPACK=1`)
- [x] Node (v24 instalado; CI usa 22) y pnpm (vía `corepack pnpm`, v12)
- [ ] Supabase CLI y Docker instalados (necesarios para Fase 2)
- [ ] Google Chrome instalado (el MCP de Playwright lo exige; hoy falla) — o cambiar `.mcp.json` a `--browser msedge`

## Fase 1 — criterios de aceptación

- [x] `pnpm build` sin errores (también lint, format:check, typecheck y 21 tests)
- [x] Instalable: `Page.getInstallabilityErrors` vacío en Edge (Lighthouse ya no tiene categoría PWA); SW registrado; la app abre sin conexión
- [ ] Headers CSP/HSTS visibles en el deploy → pendiente de Vercel. En local, `pnpm preview` sirve los mismos headers (sin HSTS) y no hubo violaciones de CSP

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
- **Memoria de Claude Code:** memoria automática integrada + este archivo. Sin plugins de terceros.

## Problemas abiertos

- Tras el push inicial (commit 8acabb9), `finance-app-tau-lac.vercel.app` responde 404 `DEPLOYMENT_NOT_FOUND`: no hay deploy en ese dominio. Causa encontrada: Vercel rechazó `vercel.json` (patrón `source` con grupos anidados, no permitido por path-to-regexp). Corregido separando las reglas; pendiente confirmar el deploy.

## Historial

- 2026-11-06 — Plan, seguridad, esquema SQL, esqueleto de Apps Script, mockups y configuración de Playwright MCP creados.
- 2026-11-06 — Fase 1: esqueleto completo, verificado en local.
