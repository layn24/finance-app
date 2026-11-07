# Progreso del proyecto

> Claude Code lee este archivo al iniciar cada sesión y lo actualiza al terminar tareas. Ver reglas en `CLAUDE.md` → "Continuidad entre sesiones".
> No escribir aquí secretos, keys, contraseñas ni datos financieros reales.

**Última actualización:** 2026-11-07
**Fase actual:** Fase 7 — Préstamos
**Estado:** 🟢 Desplegada; ajustes de prueba del usuario listos en local (commit sin push) — falta aplicar `0007`

## Siguiente paso

1. Usuario: `supabase db push --remote` (aplica `0007_edit_loan_payment.sql`). **Antes** del push del código.
2. Push → CI verde → en el teléfono: editar una devolución y un aporte; escribir un monto con el teclado abierto.
3. Después: "Ejecuta la Fase 8" (Inicio, Resumen/dashboard y diseño de escritorio).

## Fase 7 — criterios de aceptación

- [x] Préstamos *Debo* / *Me deben* (pestañas), crear/editar/eliminar, estado activo/pagado/cancelado
- [x] Cuota por sistema francés y tabla de amortización con **aritmética entera exacta (BigInt)**, redondeo half-up al céntimo; la última cuota absorbe el redondeo
- [x] **Tests de amortización contra casos conocidos**: $10k 12 % 12m = 888,49; $200k 6 % 360m = 1 199,10; $100k 5 % 360m = 536,82; $25k 6,99 % 60m = 494,91; ₡5M 15 % 60m = 118 949,65 (verificado con decimales de 60 dígitos)
- [x] Pagos con capital/interés/cargos (interés sugerido sobre el saldo, editable); capital pagado ≤ principal (trigger)
- [x] Saldo pendiente, % pagado, intereses pagados, próxima fecha de pago (día de pago o día de inicio, ajustado al fin de mes) y aviso de cuota atrasada
- [x] Vincular pago con movimiento: `record_loan_payment()` crea pago + gasto/ingreso en una transacción (security invoker); borrar el pago borra el movimiento
- [x] pgTAP `05_loans` (atomicidad, moneda, tope de capital, aislamiento, aal1); 102 tests unitarios/componentes + 173 pgTAP; probado en local (412 px, 1280 px)
- [x] Pedido del usuario — dinero prestado a personas (*Me deben*): fecha esperada de devolución (`due_date`, migración 0006), aviso de vencido, "Registrar devolución" sin interés/cargos, atajo "Todo", sin vincular ingreso por defecto; intereses y cuotas en sección opcional
- [x] Migraciones 0005 y 0006 en la nube
- [x] Ajustes tras prueba del usuario: editar pagos/devoluciones (`update_loan_payment()`, actualiza el movimiento vinculado; migración 0007) y aportes/retiros de ahorro; barra inferior oculta mientras se escribe + `interactive-widget=resizes-content` + `scroll-padding` para que el teclado no tape el campo
- [ ] Prueba en el teléfono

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
- **Bloqueo: opciones 60 min y "Nunca"** (pedido del usuario para probar más rápido, en vez de desactivar MFA, que habría requerido tocar RLS en producción). "Nunca" muestra un aviso; MFA sigue obligatorio al iniciar sesión.
- **Desbloqueo con TOTP** en vez de PIN local: no hay que guardar/hashear un PIN en el dispositivo y el factor ya existe. WebAuthn (biometría) queda para la Fase 10. Al bloquear se desmonta la app y se limpia la caché de consultas.
- **`@hookform/resolvers`** (fuera del stack listado): puente oficial react-hook-form ↔ zod.
- **Sin librería de QR:** Supabase devuelve el QR como SVG `data:` (permitido por `img-src data:`).
- **Supabase CLI 3:** `supabase db push` apunta a la BD **local** por defecto; para la nube: `supabase link --project-ref <ref>` y `supabase db push --remote`. Migraciones primero, código después.
- **Actualizaciones de la PWA:** además de al abrir, se buscan al volver a la app (`visibilitychange`) y cada hora; la PWA instalada en Android puede quedar viva días en segundo plano y nunca veía el aviso.
- **Vercel env vars:** `VITE_*` se incrustan en el build; deben estar marcadas para _Production_ y requieren redeploy sin caché. El primer deploy de la Fase 3 salió sin ellas (pantalla en blanco) — resuelto.
- **Moneda por cuenta:** cada movimiento usa la moneda de su cuenta; una tarjeta bimoneda se registra como dos cuentas (₡ y $). Así los saldos nunca mezclan monedas. En el formulario, el selector ₡/$ y la cuenta van justo debajo del monto (antes la cuenta estaba al final y el usuario no podía cambiar de $ a ₡).
- **Categorías sugeridas con botón** (no automáticas al leer): evita escrituras implícitas y que reaparezcan si el usuario las borra todas.
- **Formularios como páginas** (no diálogos) también en escritorio por ahora; `<select>` nativo (mejor en Android) y `<dialog>` nativo para confirmar: sin dependencias nuevas.
- **Préstamos:** interés mensual = saldo × tasa/12 (los bancos pueden calcular por días; la tabla lo advierte). El pago vinculado es un solo movimiento por el total (capital + interés + cargos). El desembolso del préstamo no se registra automáticamente.
- **Sin autofocus en el monto** (pedido del usuario: el teclado movía toda la pantalla al entrar). Registrar un gasto queda en 4 toques: (+) → monto → categoría → Guardar.
- **Aportes de ahorro = seguimiento de la meta** (confirmado por el usuario): no mueven dinero entre cuentas ni afectan saldos; si el dinero se mueve, se registra aparte como transferencia.
- **Rollover de un mes:** lo no gastado del mes anterior (si ese mes tenía presupuesto) se suma; sin arrastre encadenado ni negativo. Simple y predecible.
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

- Recordatorio: si el usuario dejó el bloqueo en "Nunca" para pruebas, volver a 5 min antes de usar la app con normalidad.
- Si un build sale roto al cargar (p. ej. faltan env vars), el aviso "Nueva versión" no llega a mostrarse porque se monta dentro de la app; la versión nueva solo entra al cerrar todas las pestañas. Mejorar en Fase 10 (registrar el SW antes de montar la app).

## Historial

- 2026-11-06 — Plan, seguridad, esquema SQL, esqueleto de Apps Script, mockups y configuración de Playwright MCP creados.
- 2026-11-06 — Fase 1 ✅: esqueleto, PWA, headers y CI; desplegado en Vercel (fix: patrón `source` inválido en vercel.json).
- 2026-11-07 — Fase 2 ✅: `0001_init.sql` (FK compuestas, RLS forzado + aal2, TRUNCATE revocado), 121 tests pgTAP, tipos generados, job `db` en CI (verde en 929b6bf); migración aplicada en la nube, Security Advisor sin alertas.
- 2026-11-07 — Fase 3 ✅: login, TOTP obligatorio (enrolar/verificar), guards aal2, cerrar sesión con limpieza local, bloqueo por inactividad con desbloqueo TOTP; probado en local (aal1 sin datos) y en producción en el teléfono del usuario.
- 2026-11-07 — Fase 4 ✅: cuentas, categorías (sugeridas vía RPC), movimientos con búsqueda/filtros, gasto en 3 toques, transferencias entre monedas, saldos por cuenta; migración 0002 en la nube; probado en el teléfono del usuario.
- 2026-11-07 — Fase 5 ✅: presupuestos por categoría/mes/moneda, `v_budget_progress` con rollover de un mes, copiar mes anterior, estados con icono+texto; test de aceptación pgTAP. Ajustes tras prueba del usuario: selector ₡/$ bajo el monto, bloqueo de guardar sin cuenta en la moneda, bloqueo 60 min/Nunca.
- 2026-11-07 — Fase 6 ✅: metas de ahorro (objetivo, fecha, cuenta), aportes/retiros con saldo nunca negativo (triggers), aporte mensual sugerido, `v_savings_progress`; tarjeta en Inicio; búsqueda de actualizaciones de la PWA al volver a la app.
