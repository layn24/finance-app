# Progreso del proyecto

> Claude Code lee este archivo al iniciar cada sesión y lo actualiza al terminar tareas. Ver reglas en `CLAUDE.md` → "Continuidad entre sesiones".
> No escribir aquí secretos, keys, contraseñas ni datos financieros reales.

**Última actualización:** 2026-11-08
**Fase actual:** Fase 11 — Operación
**Estado:** 🟢 Keep-alive y backup funcionando en la nube (primer backup cifrado OK el 2026-11-08); faltan `db push` de 0011 y Security Advisor

## Siguiente paso

1. Usuario: verificar `finanzas-AAAA-MM-DD.tar.gz.age` en `finance-backups/weekly/`.
2. Usuario: `supabase db push --remote` (aplica `0011_retention_jobs.sql`: retención diaria con pg_cron), si no se hizo.
3. Usuario: revisar Security Advisor tras 0009–0011. Con eso se cierra la Fase 11.
4. Opcional: probar `restore-local.sh` con el `.age` real descargado de `finance-backups`.
5. Después: rediseño completo de la UI (plan abajo). Pendientes opcionales de SEGURIDAD §8/§3: exportación completa, "Eliminar todos mis datos", modo privado, WebAuthn; TWA (opcional del plan).

## Fase 11 — criterios de aceptación

- [x] Keep-alive diario (`keepalive.yml`, `psql` con `SUPABASE_DB_URL`, solo un `count(*)`)
- [x] Backup semanal (`backup.yml` + `scripts/backup/backup.sh`): dump roles/esquema/datos (`public` + usuarios `auth`, sin sesiones/tokens/rate-limit), verificación de tablas, `age -R` → repo privado (últimos 12) con deploy key; nunca artifact (repo público)
- [x] **Restauración probada** en local (`restore-local.sh`): conteos idénticos antes/después (usuarios, MFA, cuentas, categorías, movimientos, presupuestos, metas, bitácora) y login 200 con los datos restaurados
- [x] Retención con pg_cron (migración 0011, pgTAP `08_retention`): bitácora de correos > 90 días y ventanas de rate limit viejas; 216 pgTAP
- [x] Checklist de SEGURIDAD §9 revisado (signups 422 y `anon` 42501 verificados en producción; headers verificados); quedan Security Advisor (usuario) y primera ejecución real del backup
- [x] Configuración del usuario + primera ejecución en la nube (keep-alive ✓, backup ✓); falta `db push` 0011 + Security Advisor

## Plan guardado: rediseño completo de la UI (opción 2, elegida por el usuario para más adelante)

Nueva paleta, tipografía, formas, tarjetas y navegación (no solo cambio de colores). Estimado: 3–4 sesiones. Usar el skill Impeccable.

1. **Dirección:** `/impeccable init` (PRODUCT.md con el usuario) → 2–3 direcciones visuales para escoger (variantes en vivo sobre la app real).
2. **Sistema de diseño:** paleta claro/oscuro (variables en `src/index.css`), tipografía (posible reemplazo de Inter), radios, sombras, componentes base (botón, campos, tarjetas, pestañas, diálogos); limpiar ~26 hex y ~47 clases de color fijas en 10 archivos; revalidar paleta de gráficas (dataviz).
3. **Pantallas:** ~30 rutas en teléfono/tablet/escritorio (`src/lib/layout.ts` ayuda); `/impeccable document` → DESIGN.md.
4. **Pulido y verificación:** contraste AA, modo oscuro, capturas en 390/768/1280/1920, 175 tests + 8 E2E (axe).

No cambia: funcionalidad, datos, colores propios de cada categoría (están en la BD), reglas de CLAUDE.md (≥ 44 px, AA, mobile-first).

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
- **Secreto HMAC fuera de la base:** solo en Supabase secrets y Script Properties; "rotar" genera uno nuevo en el navegador y guía los 2 pasos (no hay superficie nueva en la BD).
- **Otra moneda sin conversión automática:** el monto cobrado depende del tipo de cambio del banco y no viene en el correo; adivinarlo descuadraría saldos. Se guarda el original solo como referencia (centésimas, nunca saldo).
- **Correos no reconocidos** viven en `email_ingest_log` (no como movimientos con monto inventado); se descartan con `dismissed_at`.
- **Recharts solo en el Resumen** (ruta lazy, chunk aparte ~115 KB gz) para no engordar el resto de la app.
- **CSV:** gastos en negativo (SUM = balance), BOM para Excel, celdas que empiezan con = + - @ se neutralizan.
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
- **Cola offline acotada:** solo movimientos nuevos manuales (editar, importados y "Por revisar" requieren conexión: deben descartar su correo o confirmar en el servidor). Sin caché de datos en disco (SEGURIDAD §3): abrir la app sin señal muestra la app pero no datos; la cola se borra al cerrar sesión.
- **"Actualizar" no hacía nada (reproducido):** si la app se abrió por primera vez y quedó abierta, la página nunca queda controlada por el SW; la versión nueva se activa sola (no hay worker en espera) y el plugin espera un evento `controlling` que no llega. `applyUpdate()` ahora recarga directo en ese caso, y en el normal pide SKIP_WAITING y recarga al activarse (con respaldo a los 4 s).
- **Estilo más llamativo, misma identidad** (pedido del usuario, skill Impeccable): balance del mes sobre superficie de marca (`hero-surface`; carrusel deslizable con 2 monedas), menú lateral en verde azulado profundo (`--sidebar-*`), pestaña activa rellena y (+) con sombra de marca, tipo de movimiento con su color semántico, categoría elegida con su propio color, totales con tinte de marca, títulos más fuertes, fondo con tinte verde azulado, selección/cursor/scrollbar de marca. Todos los pares de color nuevos verificados ≥ 4.5:1; axe sin violaciones en claro/oscuro.
- **Animaciones solo con CSS** (tw-animate-css + keyframes propios; sin librería): `animation-fill-mode: backwards` en la entrada de pantalla — con `both` el `transform` final rompía `position: fixed` (barra de selección fuera de pantalla).
- **Borrado múltiple sin pagos de préstamo:** esos movimientos se gestionan desde Préstamos para no descuadrar el saldo del préstamo.
- **E2E:** `@playwright/test` + `@axe-core/playwright` (dev, justificados: E2E del stack y auditoría AA automática). En Windows el `webServer` de Playwright se cae al compilar: localmente `pnpm build` (con `VITE_*` locales) + `pnpm preview --port 4173` y luego `pnpm e2e` (reusa el servidor).
- **Backup — pipefail:** el paso _Dump and encrypt_ usa `shell: bash` (activa `-o pipefail`) y comprueba que el archivo exista; antes un `backup.sh` fallido quedaba en verde por el `| tail`.
- **Deploy key:** `Permission denied (publickey)` en Actions = la privada del secreto no corresponde a la deploy key o tiene passphrase; el README ahora verifica el par con `ssh -T` antes de usarlo.
- **Guías:** paso a paso con enlaces directos, ubicación de botones, comandos PowerShell y "✅ Debe verse" (pedido del usuario).
- **Memoria de Claude Code:** memoria automática integrada + este archivo. Sin plugins de terceros.

## Problemas abiertos

- Recordatorio: si el usuario dejó el bloqueo en "Nunca" para pruebas, volver a 5 min antes de usar la app con normalidad.

## Historial

- 2026-11-06 — Plan, seguridad, esquema SQL, esqueleto de Apps Script, mockups y configuración de Playwright MCP creados.
- 2026-11-06 — Fase 1 ✅: esqueleto, PWA, headers y CI; desplegado en Vercel (fix: patrón `source` inválido en vercel.json).
- 2026-11-07 — Fase 2 ✅: `0001_init.sql` (FK compuestas, RLS forzado + aal2, TRUNCATE revocado), 121 tests pgTAP, tipos generados, job `db` en CI (verde en 929b6bf); migración aplicada en la nube, Security Advisor sin alertas.
- 2026-11-07 — Fase 3 ✅: login, TOTP obligatorio (enrolar/verificar), guards aal2, cerrar sesión con limpieza local, bloqueo por inactividad con desbloqueo TOTP; probado en local (aal1 sin datos) y en producción en el teléfono del usuario.
- 2026-11-07 — Fase 4 ✅: cuentas, categorías (sugeridas vía RPC), movimientos con búsqueda/filtros, gasto en 3 toques, transferencias entre monedas, saldos por cuenta; migración 0002 en la nube; probado en el teléfono del usuario.
- 2026-11-07 — Fase 5 ✅: presupuestos por categoría/mes/moneda, `v_budget_progress` con rollover de un mes, copiar mes anterior, estados con icono+texto; test de aceptación pgTAP. Ajustes tras prueba del usuario: selector ₡/$ bajo el monto, bloqueo de guardar sin cuenta en la moneda, bloqueo 60 min/Nunca.
- 2026-11-07 — Fase 6 ✅: metas de ahorro (objetivo, fecha, cuenta), aportes/retiros con saldo nunca negativo (triggers), aporte mensual sugerido, `v_savings_progress`; tarjeta en Inicio; búsqueda de actualizaciones de la PWA al volver a la app.
- 2026-11-07 — Fase 7 ✅: préstamos Debo/Me deben, cuota francesa y amortización con BigInt (tests contra casos publicados), pagos con capital/interés/cargos, `record/update/delete_loan_payment()` con movimiento vinculado, fecha de devolución (`due_date`) y aviso de vencido; edición de pagos y aportes; barra inferior oculta al escribir. Migraciones 0005–0007.
- 2026-11-07 — Fase 8 ✅: Resumen (KPIs, tendencia 6 meses con Recharts lazy, ranking, tabla con estado, CSV), vistas `v_daily_summary`/`v_category_spend`, test de aceptación de totales, barrido de 26 rutas en 4 anchos; últimos movimientos filtrados por moneda.
- 2026-11-07 — Fase 9 ✅: Edge Function `ingest-receipt` (HMAC, idempotencia, rate limit), Apps Script con parsers BAC (SINPE recibido/enviado, pago de servicios, tarjeta), "Por revisar", reglas de comercio, Ajustes → Gmail, compras en otra moneda (0010); migraciones 0009–0010; validado por el usuario con correos reales.
- 2026-11-08 — Fase 10 ✅: cola offline (IndexedDB), aviso de versión fuera de React (+ arreglo de "Actualizar" sin efecto), E2E Playwright + axe en CI, diseño de escritorio/tablet, borrado múltiple, animaciones, estilo más llamativo (Impeccable) y fondo decorativo.
