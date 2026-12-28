# Progreso del proyecto

> Claude Code lee este archivo al iniciar cada sesión y lo actualiza al terminar tareas. Ver reglas en `CLAUDE.md` → "Continuidad entre sesiones".
> No escribir aquí secretos, keys, contraseñas ni datos financieros reales.

**Última actualización:** 2026-12-28
**Fase actual:** Plan terminado (0–11 ✅) + rediseño ✅ + SEGURIDAD §8 ✅ + Etapa 3 ✅ (PRs #11 y #12 mergeados) + refresco de listas ✅ (PR #13) + recurrentes ✅ (PR #17, migración 0013 en la nube) + huella local ✅ (PR #18)
**Estado:** 🟢 En verde (pgTAP 256, 233 unitarios, E2E en verde local y en CI)

## Siguiente paso

1. Usuario: probar en el teléfono Ajustes → Seguridad → Activar huella y Ajustes → Recurrentes (crear uno y ver que aparezca en Por revisar o directo en movimientos).
2. Usuario: cerrar sin mergear los PRs #14 (huella con MFA de Supabase) y #16 (revert innecesario: el #15 se había mergeado en la rama de la huella, no en `main`); borrar el token de Supabase que se expuso en el chat.
3. Usuario: probar que descifra el backup nuevo con su clave privada. Más bancos en Gmail: después (hoy usa uno solo).

## Pendientes en curso (2026-12-20)

- [x] Equipo nuevo: Node 22 (scoop `nodejs22`), Supabase CLI 3.7, dependencias e identidad de git local
- [x] Dependabot integrado (29 npm + 2 acciones) y avisos altos/críticos de `cross-spawn`/Vite corregidos (solo herramientas de desarrollo)
- [x] Exportación completa en Ajustes (JSON con todas las tablas, CSV de todos los movimientos) y CSV mensual sin tope de 1000 filas — probada con E2E nuevo (`e2e/export.spec.ts`: JSON con las 12 tablas, CSV completo y mensual)
- [x] WSL 2 + Docker + Chrome funcionando en el equipo nuevo; pgTAP y E2E corridos en la rama; `gh` (scoop) y Supabase CLI con sesión y proyecto enlazado
- [x] "Eliminar todos mis datos" (Ajustes): migración 0012, pgTAP con dos usuarios (`09_…`), unitarios y E2E con usuario propio (`delete-data.spec.ts`, TOTP real)
- [x] Modo privado: `₡ ••••` en todos los montos (formateadores + eje del gráfico), ojo en el encabezado (30 s), interruptor en Ajustes → Seguridad; unitarios + E2E `private-mode.spec.ts`
- [x] Listas que no se refrescaban al cambiar la categoría (sobre todo «Por revisar» al confirmar una importación desde el formulario): todas las mutaciones de movimientos usan `src/lib/invalidateMovements.ts` (transacciones, revisar, préstamos, borrar categoría); E2E `review-refresh.spec.ts` falla sin el arreglo y pasa con él
- [x] Movimientos recurrentes: migración 0013 (`recurring_transactions` con RLS + aal2, frecuencia semanal/mensual/anual calculada desde la fecha de inicio sin arrastrar el día, `generate_recurring_transactions()` idempotente, pg_cron diario 00:15 CR, también al abrir la app y al guardar), pantalla Ajustes → Recurrentes, «Hacer recurrente» desde un movimiento, sección propia en Por revisar, exportación y «Eliminar todos mis datos» incluyen la tabla; pgTAP `10_recurring` + E2E `recurring.spec.ts` + axe
- [x] Desbloqueo con huella **local** (WebAuthn del navegador, sin Supabase): Ajustes → Seguridad → Activar/Quitar huella; la pantalla de bloqueo ofrece huella o código; se exige verificación del usuario (bit UV) y la credencial guardada; se olvida al cerrar sesión. Unitarios + E2E `passkey.spec.ts` (autenticador virtual de Chrome, en `localhost`)
- [x] Avisos ámbar → tokens `--warning-*` (9 archivos, sin `amber-` en `src`); colores medidos iguales a los anteriores en claro y oscuro; documentado en DESIGN.md

- [ ] Importador de Gmail: lleva la cuenta por **mensaje** (User Properties) y no por hilo; antes, un comprobante agrupado en una conversación ya procesada se perdía. No confirmado que los correos reales de BAC se agrupen. Falta: mergear el PR y que el usuario pegue el `Code.gs` nuevo en Apps Script (README → «Actualizar el script»)

## Fase 0 — checklist

- [x] Repositorio GitHub `layn24/finance-app` — **público** desde 2026-11-06 (decisión del usuario)
- [x] Proyecto Supabase creado (ref en `vercel.json` → CSP) — URL y anon key solo en `.env.local` y Vercel
- [x] Proyecto Vercel: `finance-app-tau-lac.vercel.app` (env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `ENABLE_EXPERIMENTAL_COREPACK=1`)
- [x] Node (v24 instalado; CI usa 22) y pnpm (vía `corepack pnpm`, v12)
- [x] Supabase CLI 3.0.0 (scoop) y Docker Desktop (`%LOCALAPPDATA%\Programs\DockerDesktop`, hay que abrirlo antes de `supabase start`)
- [x] Google Chrome instalado; Playwright MCP funciona (equipo anterior; en el nuevo falta Chrome: winget solo lo instala para toda la máquina)

## Decisiones tomadas

- **Hosting:** Vercel Hobby (uso personal no comercial). Netlify descartado por el tope de 300 créditos/mes que pausa el sitio.
- **Backend:** Supabase Free con keep-alive diario y backup cifrado semanal (Free pausa tras 7 días sin actividad y no tiene backups).
- **Gmail:** Google Apps Script en la cuenta propia en vez de OAuth/Gmail API (scopes restringidos: verificación + CASA, o tokens que vencen cada 7 días en modo prueba). Solo se envían campos extraídos, firmados con HMAC.
- **Seguridad:** RLS forzado en todas las tablas + MFA obligatorio (aal2); signups desactivados. _Leaked password protection_ no disponible en Free (requiere Pro); se compensa con MFA + contraseña única de gestor.
- **Montos:** enteros en unidad mínima (céntimos), CRC y USD. Parseo: 1–2 dígitos tras el último separador = decimales; grupos de 3 = miles.
- **Bloqueo: opciones 60 min y "Nunca"** (pedido del usuario para probar más rápido, en vez de desactivar MFA, que habría requerido tocar RLS en producción). "Nunca" muestra un aviso; MFA sigue obligatorio al iniciar sesión.
- **Desbloqueo con TOTP** en vez de PIN local: no hay que guardar/hashear un PIN en el dispositivo y el factor ya existe. La huella llegó después como desbloqueo local (ver abajo). Al bloquear se desmonta la app y se limpia la caché de consultas.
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
- **Clave `age` nueva (2026-12-20):** la privada anterior se perdió; los 7 backups viejos eran ilegibles y se borraron (historial de `finance-backups` reiniciado, deploy key intacta). La nueva es post-cuántica (`age1pq1…`, `rage` 0.13); CI instala `age` v1.4.0 fijado por SHA-256 porque el de `apt` no la soporta. La privada solo en el gestor de contraseñas + USB del usuario.
- **Supabase CLI 3.7 en CI y local** (`backup.yml` sigue en 3.0.0): la versión debe coincidir para que el chequeo de tipos generados no falle; 3.7 marca no nulas las columnas agregadas de las vistas.
- **Fuentes:** Bricolage Grotesque + Atkinson Hyperlegible Next autoalojadas, solo latin + latin-ext (~113 KB). Atkinson no trae ₡: Bricolage va segunda en la pila de texto y pone el ₡ siempre.
- **Billete:** "Vas justo" con ≥ 80 % usado o gasto > 1,1 × la parte del mes transcurrida; "Te pasaste" si gasto > límite. Sin presupuesto en la moneda: balance del mes en negro carreta + enlace para definirlo.
- **Archivos:** en Windows `billete.ts` y `Billete.tsx` chocan (mayúsculas): la lógica vive en `billeteState.ts`.
- **Tema oscuro:** clase `.dark` aplicada desde el bundle (sin script inline, por CSP `script-src 'self'`).
- **Dependencias fuera del stack (justificar en PR):** `@fontsource-variable/bricolage-grotesque` + `@fontsource-variable/atkinson-hyperlegible-next` (fuentes autoalojadas; reemplazan Inter), `@vite-pwa/assets-generator` (dev, genera iconos), `prettier`, `eslint-config-prettier`, `jsdom`, `@testing-library/*`, `tw-animate-css` (requerido por shadcn).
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
- **Rediseño — evitar** (usuario): parecer app de banco, gamificación, minimalismo vacío, interfaz recargada. Claro y oscuro con igual prioridad; estructura de Inicio y navegación libre (funcionalidad igual).
- **Rediseño — decisiones** (detalle en `DESIGN.md`): rojo carreta solo para lo vivo/destructivo; en oscuro el relleno sigue rojo (#c8281e) y el texto rojo usa `--primary-ink`; naranja solo para "Vas justo"; gastos en tinta con "−" (U+2212); colones enteros sin ",00"; un solo vocabulario de estado; una sola animación (el billete cuenta desde lo último visto, en memoria, se borra al bloquear/cerrar sesión).
- **Formulario: 6 categorías más usadas + "Ver todas"** (pedido del usuario): orden por movimientos de los últimos 3 meses (`v_category_spend`, sin datos nuevos ni nada en disco); la seleccionada siempre visible; con ≤ 6 se ven todas. La primera vez (sin historial) se ve el orden normal.
- **Transiciones** (pedido del usuario, 2026-11-08; revierte el "un solo momento" del revisor): pantallas entran según su lugar (pestañas en orden, subpantallas desde la derecha, atrás desde la izquierda; escritorio solo sube), listas escalonadas una vez, barras que se llenan, color del billete que se funde. Reducir movimiento: solo fundidos de 150 ms.
- **Scroll y foco al navegar:** `ScrollRestoration` (pantalla nueva arriba, "atrás" restaura); el foco pasa al título (`h1`) de la pantalla nueva sin mover el scroll. Filtros y cambio de mes usan `preventScrollReset`. Antes el scroll quedaba abajo al cambiar de vista (reportado por el usuario).
- **Íconos PWA:** se generan de `public/favicon.svg` con `pnpm icons`; al regenerarlos hay que volver a incrustar su origen (`impeccable embed-prompt`).
- **Eliminar todos mis datos:** el TOTP reciente se comprueba en la base con el claim `amr` del JWT (≤ 5 min); verificado contra Auth local que un `challengeAndVerify` en sesión aal2 renueva ese timestamp. `security definer` porque `email_ingest_log` no admite DELETE del cliente (allow-list en `00_schema_security`). Conserva usuario y MFA; el perfil vuelve a valores por defecto. Lógica en `wipeData.ts` (choque de mayúsculas con `DeleteAllData.tsx` en Windows).
- **`<dialog>` dispara `close` también al cerrarlo por código:** en flujos de varios pasos, `onCancel` solo debe actuar si ese paso sigue activo (lo atrapó el E2E).
- **Modo privado en un solo lugar:** `formatMoney`/`formatMoneyHeadline`/`formatForeign` leen `amountsHidden()` (`src/lib/privacy.ts`), así nada nuevo se escapa; las rutas pasan por `PrivacyAware` porque los `element` de React Router son objetos estables y React no re-renderizaría las pantallas (sin remontar: no se pierde lo escrito). Lo que formatee dinero con `Intl` propio debe enmascarar aparte (hoy solo el eje de `TrendChart`).
- **Huella = desbloqueo local, no factor MFA (2026-12-20):** Supabase en la nube rechaza activar MFA WebAuthn («not currently supported»). La passkey vive solo en el navegador y solo reemplaza al TOTP en la pantalla de bloqueo; iniciar sesión y «Eliminar todos mis datos» siguen pidiendo TOTP (aal2). Plataforma + `userVerification: 'required'` (sin llaves USB).
- **Recurrentes:** próxima fecha = inicio + n × intervalo (columna generada), así 31 ene → 28 feb → 31 mar sin arrastre; se generan por pg_cron (00:15 CR), al abrir la app y al guardar; tope 60 por plantilla y corrida; `auto_confirm` decide si van a Por revisar.
- **PRs apilados:** mergear un PR cuya base es otra rama no llega a `main`; abrir los PRs siempre contra `main` salvo que se pida lo contrario.
- **Memoria de Claude Code:** memoria automática integrada + este archivo. Sin plugins de terceros.

## Problemas abiertos

- **Repo público** otra vez (2026-12-20; el usuario lo había puesto privado un tiempo). En repos públicos GitHub puede desactivar los workflows programados tras 60 días sin actividad: revisar Backup y Keep-alive si pasa mucho sin commits.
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
- 2026-11-08 — Fase 11 ✅: keep-alive diario, backup semanal cifrado (age) al repo privado `finance-backups` (primer backup en la nube OK), restauración probada en local, retención con pg_cron (0011 en la nube). Security Advisor: solo _Leaked Password Protection_ (requiere Pro) e info de `ingest_rate_limit` sin políticas (intencional: solo service_role).
- 2026-11-08 — Rediseño de la UI ✅ (Impeccable): PRODUCT.md, dirección «Billete de Sarchí» escogida por el usuario (billete + Sarchí, sin rueda), tokens/fuentes/shell/Inicio/Presupuesto/Resumen, ícono nuevo, revisión final independiente (2 rondas de correcciones → *ship*) y DESIGN.md. 195 tests + 8 E2E (axe) en verde.
