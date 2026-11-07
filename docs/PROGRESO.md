# Progreso del proyecto

> Claude Code lee este archivo al iniciar cada sesión y lo actualiza al terminar tareas. Ver reglas en `CLAUDE.md` → "Continuidad entre sesiones".
> No escribir aquí secretos, keys, contraseñas ni datos financieros reales.

**Última actualización:** 2026-11-07
**Fase actual:** Fase 3 — Autenticación
**Estado:** 🟢 Desplegada (96db99e, CI verde); falta solo la prueba del usuario en su teléfono

## Siguiente paso

1. Usuario: en el teléfono abrir la app, iniciar sesión, escanear el QR con la app de autenticación, probar bloqueo y cerrar sesión. Si ya la había abierto antes, cerrar todas sus pestañas/la PWA una vez para que cargue la versión nueva.
2. Confirmar si _Leaked password protection_ estaba disponible en el plan Free; si no, anotarlo en `docs/SEGURIDAD.md`.
3. Después: "Ejecuta la Fase 4" (cuentas, categorías y movimientos).

## Fase 3 — criterios de aceptación

- [x] Login email+contraseña; errores genéricos en español (no revela si el correo existe)
- [x] TOTP obligatorio: enrolamiento la primera vez (QR + clave manual), verificación en cada login; rutas protegidas exigen aal2 y recuerdan la ruta pedida
- [x] Sin TOTP no hay datos: probado en local con sesión aal1 → `select` devuelve 0 filas e `insert` da 42501; con aal2 funciona
- [x] Cerrar sesión: `signOut` global (fallback local), `queryClient.clear()`, borra IndexedDB, caches (excepto precache del shell) y estado de bloqueo
- [x] Bloqueo por inactividad (1/5/15/30 min, 5 por defecto) que sobrevive a recargas; desbloqueo con código TOTP; 5 fallos → cierra sesión
- [x] probar-pwa (412×915, oscuro, 1280): sin objetivos < 44 px, sin scroll horizontal, sin errores de consola salvo 422 esperados
- [ ] Probado en producción con el usuario real

## Hecho en Fase 3

- `src/lib/supabase.ts`, `src/lib/queryClient.ts`; `AppProviders` (Query + Auth) como ruta raíz
- `features/auth`: `AuthProvider` (estado `signedOut/needsEnroll/needsVerify/ready`), guards `RequireAal2` / `AuthStep`, Login, MfaEnroll, MfaVerify, `signOutAndClear`
- `features/lock`: `LockGate` + `LockScreen` + `lockStorage`; Ajustes → Seguridad (tiempo, bloquear ahora, cerrar sesión); "Cerrar sesión" en Más
- 40 tests (guards, login, sign-out, lock storage, authStatus)

## Fase 0 — checklist

- [x] Repositorio GitHub `layn24/finance-app` — **público** desde 2026-11-06 (decisión del usuario)
- [x] Proyecto Supabase creado (ref en `vercel.json` → CSP) — URL y anon key solo en `.env.local` y Vercel
- [x] Proyecto Vercel: `finance-app-tau-lac.vercel.app` (env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `ENABLE_EXPERIMENTAL_COREPACK=1`)
- [x] Node (v24 instalado; CI usa 22) y pnpm (vía `corepack pnpm`, v12)
- [x] Supabase CLI 3.0.0 (scoop) y Docker Desktop (`%LOCALAPPDATA%\Programs\DockerDesktop`, hay que abrirlo antes de `supabase start`)
- [x] Google Chrome instalado; Playwright MCP funciona

## Decisiones tomadas

- **Hosting:** Vercel Hobby (uso personal no comercial). Netlify descartado por el tope de 300 créditos/mes que pausa el sitio.
- **Backend:** Supabase Free con keep-alive diario y backup cifrado semanal (Free pausa tras 7 días sin actividad y no tiene backups).
- **Gmail:** Google Apps Script en la cuenta propia en vez de OAuth/Gmail API (scopes restringidos: verificación + CASA, o tokens que vencen cada 7 días en modo prueba). Solo se envían campos extraídos, firmados con HMAC.
- **Seguridad:** RLS forzado en todas las tablas + MFA obligatorio (aal2); signups desactivados.
- **Montos:** enteros en unidad mínima (céntimos), CRC y USD. Parseo: 1–2 dígitos tras el último separador = decimales; grupos de 3 = miles.
- **Desbloqueo con TOTP** en vez de PIN local: no hay que guardar/hashear un PIN en el dispositivo y el factor ya existe. WebAuthn (biometría) queda para la Fase 10. Al bloquear se desmonta la app y se limpia la caché de consultas.
- **`@hookform/resolvers`** (fuera del stack listado): puente oficial react-hook-form ↔ zod.
- **Sin librería de QR:** Supabase devuelve el QR como SVG `data:` (permitido por `img-src data:`).
- **Vercel env vars:** `VITE_*` se incrustan en el build; deben estar marcadas para _Production_ y requieren redeploy sin caché. El primer deploy de la Fase 3 salió sin ellas (pantalla en blanco) — resuelto.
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

- Si un build sale roto al cargar (p. ej. faltan env vars), el aviso "Nueva versión" no llega a mostrarse porque se monta dentro de la app; la versión nueva solo entra al cerrar todas las pestañas. Mejorar en Fase 10 (registrar el SW antes de montar la app).

## Historial

- 2026-11-06 — Plan, seguridad, esquema SQL, esqueleto de Apps Script, mockups y configuración de Playwright MCP creados.
- 2026-11-06 — Fase 1 ✅: esqueleto, PWA, headers y CI; desplegado en Vercel (fix: patrón `source` inválido en vercel.json).
- 2026-11-07 — Fase 2 ✅: `0001_init.sql` (FK compuestas, RLS forzado + aal2, TRUNCATE revocado), 121 tests pgTAP, tipos generados, job `db` en CI (verde en 929b6bf); migración aplicada en la nube, Security Advisor sin alertas.
