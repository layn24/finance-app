# Progreso del proyecto

> Claude Code lee este archivo al iniciar cada sesión y lo actualiza al terminar tareas. Ver reglas en `CLAUDE.md` → "Continuidad entre sesiones".
> No escribir aquí secretos, keys, contraseñas ni datos financieros reales.

**Última actualización:** 2026-11-07
**Fase actual:** Fase 4 — Cuentas, categorías y movimientos
**Estado:** 🟢 Desplegada (migración 0002 en la nube, CI verde); falta la prueba del usuario en el teléfono

## Siguiente paso

1. Usuario, en el teléfono: crear categorías sugeridas, agregar cuentas y registrar un gasto (cerrar la app una vez si no aparece la versión nueva).
2. Después: "Ejecuta la Fase 5" (presupuestos).

## Fase 4 — criterios de aceptación

- [x] CRUD de cuentas (archivar; no se borra si tiene movimientos) y categorías (iconos y colores fijos; archivar/eliminar)
- [x] Categorías sugeridas: 15 de gasto + 5 de ingreso vía `seed_default_categories()` (idempotente, SECURITY INVOKER → pasa por RLS + aal2)
- [x] Movimientos: lista agrupada por día (hora CR), búsqueda (comercio, nota y nombre de categoría), filtros por tipo/cuenta/categoría en la URL, "Cargar más" (50 por página)
- [x] Nuevo/editar movimiento: gasto en 3 toques desde Inicio ((+) → categoría → Guardar, con el monto enfocado al abrir); cuenta por defecto = última usada
- [x] Transferencias, incluso entre monedas (`to_amount_minor` = monto acreditado); saldos por cuenta en `v_account_balances`
- [x] CRC/USD: moneda del movimiento = la de la cuenta (trigger); no se cambia la moneda de una cuenta con movimientos
- [x] Tests: 60 unitarios/componentes (cálculos de montos, formulario, fechas) + 138 pgTAP; probado en local con Playwright (412 px, oscuro, 1280 px, sin objetivos < 44 px)
- [ ] Migración aplicada en la nube y probado en el teléfono

## Hecho en Fase 4

- Migración `0002`: `to_amount_minor`, trigger de monedas, bloqueo de cambio de moneda, índices, `v_account_balances`, `seed_default_categories()`; test `02_accounts_transactions`
- `features/accounts`, `features/categories`, `features/transactions` (api con TanStack Query, páginas y formularios rhf+zod); `txForm.ts` puro y probado
- Inicio: tarjeta "Configura tu app", balance del mes por moneda (`v_monthly_summary`) y saldos por cuenta
- Componentes: `Select` nativo, `ConfirmDialog` (`<dialog>`), `ColorSwatches`, `QueryState`; `PageHeader` con botón Volver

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
- **Seguridad:** RLS forzado en todas las tablas + MFA obligatorio (aal2); signups desactivados. _Leaked password protection_ no disponible en Free (requiere Pro); se compensa con MFA + contraseña única de gestor.
- **Montos:** enteros en unidad mínima (céntimos), CRC y USD. Parseo: 1–2 dígitos tras el último separador = decimales; grupos de 3 = miles.
- **Desbloqueo con TOTP** en vez de PIN local: no hay que guardar/hashear un PIN en el dispositivo y el factor ya existe. WebAuthn (biometría) queda para la Fase 10. Al bloquear se desmonta la app y se limpia la caché de consultas.
- **`@hookform/resolvers`** (fuera del stack listado): puente oficial react-hook-form ↔ zod.
- **Sin librería de QR:** Supabase devuelve el QR como SVG `data:` (permitido por `img-src data:`).
- **Supabase CLI 3:** `supabase db push` apunta a la BD **local** por defecto; para la nube: `supabase link --project-ref <ref>` y `supabase db push --remote`. Migraciones primero, código después.
- **Vercel env vars:** `VITE_*` se incrustan en el build; deben estar marcadas para _Production_ y requieren redeploy sin caché. El primer deploy de la Fase 3 salió sin ellas (pantalla en blanco) — resuelto.
- **Moneda por cuenta:** cada movimiento usa la moneda de su cuenta; una tarjeta bimoneda se registra como dos cuentas (₡ y $). Así los saldos nunca mezclan monedas.
- **Categorías sugeridas con botón** (no automáticas al leer): evita escrituras implícitas y que reaparezcan si el usuario las borra todas.
- **Formularios como páginas** (no diálogos) también en escritorio por ahora; `<select>` nativo (mejor en Android) y `<dialog>` nativo para confirmar: sin dependencias nuevas.
- **Búsqueda:** el texto se sanea (sin `,()*%_"':\`) antes de ir dentro de `or=(...)` de PostgREST; los ids de filtros se validan como UUID.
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
- 2026-11-07 — Fase 3 ✅: login, TOTP obligatorio (enrolar/verificar), guards aal2, cerrar sesión con limpieza local, bloqueo por inactividad con desbloqueo TOTP; probado en local (aal1 sin datos) y en producción en el teléfono del usuario.
