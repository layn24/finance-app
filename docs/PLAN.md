# Finanzas Personales PWA — Plan de implementación

> Documento pensado para ejecutarse por fases con Claude Code. Cada fase tiene objetivo, entregables, criterios de aceptación y un _prompt sugerido_ para pegar en Claude Code.
> Fecha de revisión de la arquitectura: noviembre 2026.

---

## 1. Resumen

App personal (un solo usuario: tú) para controlar **gastos, ingresos, presupuestos, ahorros y préstamos**, instalable en Android como **PWA**, con **importación automática de gastos desde los comprobantes que llegan a Gmail**.

Principios:

1. **Seguridad y privacidad primero** — los datos financieros solo son legibles por tu usuario (RLS en Postgres), nada de analítica de terceros, mínimo de datos guardados del correo.
2. **Costo $0** — todo en planes gratuitos, con mitigación de sus limitaciones.
3. **Sencillo** — interfaz moderna, pocos toques para registrar un gasto, nada que no uses.

---

## 2. Revisión de tus sugerencias

| Sugerencia                                                           | Veredicto                          | Comentario                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **PWA instalable en Android**                                        | ✅ Recomendado                     | Chrome Android instala PWAs con icono propio, pantalla completa y funciona offline parcial. Más adelante se puede empaquetar como TWA para Play Store sin reescribir nada.                                                                                                                                                                                                                                                                                               |
| **Supabase (BD + Auth)**                                             | ✅ Recomendado, con 3 mitigaciones | Postgres real con Row Level Security, Auth con MFA, Edge Functions. Plan Free: 500 MB de BD (sobra para años de movimientos personales), 2 proyectos activos. **Limitaciones:** (1) **el proyecto se pausa tras ~7 días sin actividad** → la sincronización de Gmail escribe a diario y además se añade un _ping_ programado; (2) **sin backups automáticos** en Free → backup cifrado semanal con GitHub Actions; (3) recursos compartidos (no importa para 1 usuario). |
| **Vercel (Hobby)**                                                   | ✅ **Elegido**                     | Gratis para uso personal no comercial (tu caso). 100 GB de transferencia/mes, despliegues ilimitados, previews por rama.                                                                                                                                                                                                                                                                                                                                                 |
| **Netlify (Free)**                                                   | ⚠️ Alternativa                     | Desde 2025 usa **300 créditos/mes con tope duro**: si se agotan, el sitio se pausa hasta el mes siguiente. Funciona, pero Vercel tiene más margen para este caso.                                                                                                                                                                                                                                                                                                        |
| **Cloudflare Pages**                                                 | 💡 Plan B                          | Ancho de banda ilimitado gratis. Buena opción si algún día Vercel no encaja.                                                                                                                                                                                                                                                                                                                                                                                             |
| **Conectar Gmail con OAuth/Gmail API desde el backend**              | ❌ **No recomendado**              | Todos los permisos que leen el buzón (`gmail.readonly`, etc.) son _restricted scopes_: para producción Google exige verificación + auditoría de seguridad CASA anual. En modo _Testing_ el _refresh token_ **expira cada 7 días**, así que tendrías que reconectar cada semana. Además, guardar un token con acceso a todo tu correo en la nube es un riesgo innecesario.                                                                                                |
| **➡️ Alternativa propuesta: Google Apps Script en tu propia cuenta** | ✅ **Recomendado**                 | Un script que vive en _tu_ cuenta de Google, corre cada 15–30 min, lee **solo** los correos con la etiqueta `finanzas/comprobantes`, extrae monto/comercio/fecha y envía **solo esos datos** a una Edge Function firmada con HMAC. Ningún token de Gmail sale de Google, no requiere verificación de app, y puedes revocarlo en un clic.                                                                                                                                 |

### Stack final

| Capa              | Tecnología                                                                          | Por qué                                                                       |
| ----------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Frontend          | **React 19 + Vite + TypeScript**                                                    | Ecosistema grande, Claude Code lo domina, build estático ideal para Vercel.   |
| PWA               | **vite-plugin-pwa** (Workbox)                                                       | Manifest, service worker, actualización controlada.                           |
| UI                | **Tailwind CSS v4 + shadcn/ui (Radix)** + **lucide-react**                          | Moderno, accesible, componentes copiables (sin dependencia pesada).           |
| Estado/datos      | **TanStack Query** + **supabase-js**                                                | Caché, reintentos, invalidación sencilla.                                     |
| Formularios       | **react-hook-form + zod**                                                           | Validación tipada, el mismo esquema zod se reutiliza en Edge Functions.       |
| Gráficos          | **Recharts**                                                                        | Suficiente para donas, barras y líneas.                                       |
| Router            | **React Router** (modo data)                                                        | Rutas protegidas simples.                                                     |
| Backend           | **Supabase**: Postgres + RLS, Auth (email + TOTP MFA), Edge Functions (Deno)        | Serverless, gratis.                                                           |
| Ingesta de correo | **Google Apps Script** (en tu cuenta) → Edge Function `ingest-receipt`              | Sin OAuth restringido, sin tokens en la nube.                                 |
| Hosting           | **Vercel Hobby**                                                                    | Deploy desde GitHub.                                                          |
| CI/CD             | **GitHub Actions**                                                                  | Lint, tests, tipos, `supabase db push`, backup cifrado semanal, _keep-alive_. |
| Tests             | **Vitest + Testing Library**, **Playwright** (E2E móvil), **pgTAP** (políticas RLS) |                                                                               |

---

## 3. Arquitectura

```
┌─────────────────────────┐          ┌──────────────────────────────────────┐
│  Android (Chrome)       │  HTTPS   │  Vercel (Hobby)                      │
│  PWA instalada          │◄────────►│  Archivos estáticos + headers CSP    │
│  - Service worker       │          └──────────────────────────────────────┘
│  - IndexedDB (mínimo)   │
└───────────┬─────────────┘
            │ supabase-js (JWT del usuario, anon key)
            ▼
┌────────────────────────────────────────────────────────────────────────┐
│  Supabase (Free)                                                        │
│  ┌──────────────┐   ┌────────────────────────┐   ┌───────────────────┐  │
│  │ Auth         │   │ Postgres + RLS         │   │ Edge Functions    │  │
│  │ email + MFA  │   │ todas las tablas con   │   │ ingest-receipt    │  │
│  │ signups OFF  │   │ user_id = auth.uid()   │   │ (HMAC, idempot.)  │  │
│  └──────────────┘   └────────────────────────┘   └─────────▲─────────┘  │
└────────────────────────────────────────────────────────────┼───────────┘
                                                             │ POST firmado
                                                             │ (solo campos extraídos)
┌────────────────────────────────────────────────────────────┴───────────┐
│  Google Apps Script (tu cuenta Gmail)                                   │
│  Trigger cada 15–30 min → busca label:finanzas/comprobantes -procesado  │
│  → parser por remitente → POST → marca label finanzas/procesado         │
└────────────────────────────────────────────────────────────────────────┘

GitHub Actions: CI · migraciones · backup cifrado semanal (pg_dump + age) · keep-alive diario
```

### Flujo de importación de comprobantes

1. En Gmail creas un **filtro** (por remitente: tu banco, tiendas, SINPE, etc.) que aplica la etiqueta `finanzas/comprobantes`.
2. Apps Script busca en `finanzas/comprobantes` los correos de los últimos 30 días que aún no ha enviado (lleva la cuenta por mensaje, no por conversación).
3. Para cada correo elige un **parser por remitente** (regex/plantilla). Extrae: `monto`, `moneda`, `comercio`, `fecha`, `últimos 4 dígitos`, `tipo` (compra/retiro/transferencia).
4. Envía `POST /functions/v1/ingest-receipt` con:
   - cuerpo JSON (solo campos extraídos + `message_id_hash = SHA-256(Message-ID)` + `sender_domain`),
   - headers `X-Timestamp` y `X-Signature = HMAC-SHA256(secret, timestamp + "." + body)`.
5. La Edge Function: valida firma y ventana de tiempo (±5 min, anti-replay), valida con zod, aplica **idempotencia** (`unique(user_id, message_id_hash)`), aplica **reglas de comercio → categoría/cuenta**, y crea el movimiento con `status = 'pending_review'` (o `confirmed` si la regla es de confianza).
6. Si el parser no reconoce el formato, el script envía solo `{message_id_hash, sender_domain, subject_hint}` y el ítem aparece en **"Por revisar"** para completarlo a mano. **Nunca se envía el cuerpo completo del correo.**
7. Apps Script recuerda el mensaje como enviado y marca el hilo con `finanzas/procesado` (solo informativo).

---

## 4. Modelo de datos (resumen)

Esquema completo en `supabase/migrations/0001_init.sql`. Montos en **enteros de unidad mínima** (céntimos) para evitar errores de redondeo; soporte **CRC y USD**.

| Tabla                                 | Propósito                                                                                            |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `profiles`                            | Preferencias: moneda base, día de inicio de mes, bloqueo automático.                                 |
| `accounts`                            | Cuentas/tarjetas/efectivo (tipo, moneda, últimos 4 dígitos para mapear comprobantes).                |
| `categories`                          | Categorías de gasto/ingreso con icono y color, jerarquía opcional.                                   |
| `transactions`                        | Gastos, ingresos y transferencias. `source` = manual / email, `status` = confirmed / pending_review. |
| `budgets`                             | Presupuesto mensual por categoría (monto, mes, rollover opcional).                                   |
| `savings_goals` + `savings_movements` | Metas de ahorro y aportes/retiros.                                                                   |
| `loans` + `loan_payments`             | Préstamos **que debes** y **que te deben**: principal, tasa, plazo, cuota, pagos.                    |
| `merchant_rules`                      | Reglas "si el comercio contiene X → categoría Y, cuenta Z".                                          |
| `email_ingest_log`                    | Bitácora de ingesta (hash del Message-ID, resultado, error). Sin contenido del correo.               |
| `exchange_rates`                      | Tipo de cambio diario CRC/USD (manual o importado).                                                  |

Vistas: `v_monthly_summary`, `v_budget_progress`, `v_loan_balance`.

---

## 5. Pantallas (ver mockups)

1. **Login** — email + contraseña, luego código TOTP.
2. **Desbloqueo rápido** — PIN local / biometría (WebAuthn) tras inactividad.
3. **Inicio** — saldo del mes, gasto vs. presupuesto, últimos movimientos, aviso de "Por revisar".
4. **Movimientos** — lista agrupada por día, búsqueda, filtros por cuenta/categoría/origen.
5. **Nuevo movimiento** — teclado numérico grande, categoría con chips, cuenta, fecha, nota.
6. **Por revisar (correo)** — comprobantes importados para confirmar/editar/descartar.
7. **Presupuesto** — progreso por categoría del mes, alertas al 80 % y 100 %.
8. **Ahorros** — metas con progreso, fecha objetivo, aportes.
9. **Préstamos** — pestañas "Debo" / "Me deben", saldo pendiente, próxima cuota, registrar pago.
10. **Ajustes** — cuentas, categorías, reglas de comercio, integración Gmail (secreto, última sincronización), seguridad, exportar/eliminar datos.

11. **Resumen (dashboard)** — presupuesto inicial / consumido / disponible, gasto del mes vs. mes anterior, ranking de categorías donde más se gasta, tendencia de 6 meses contra el presupuesto, tabla de presupuesto por categoría con estado (en rango / alerta / excedido) y últimos movimientos.

Navegación inferior en móvil: **Inicio · Movimientos · (+) · Presupuesto · Más** (Más → Ahorros, Préstamos, Ajustes). El Resumen se abre desde Inicio ("Ver resumen") y en escritorio es una entrada del menú lateral.

### Diseño adaptable (teléfono, tablet, laptop/PC)

La app es **mobile-first** pero debe verse bien en cualquier pantalla. Breakpoints (Tailwind):

| Ancho              | Layout                                                                                                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| < 768 px (`base`)  | Una columna, barra de navegación inferior, botón (+) flotante.                                                                                             |
| 768–1023 px (`md`) | Tarjetas y KPIs en 2 columnas; navegación inferior.                                                                                                        |
| ≥ 1024 px (`lg`)   | **Menú lateral** fijo (reemplaza la barra inferior), KPIs en fila de 4, gráficos lado a lado, tablas completas, botón "Nuevo movimiento" en el encabezado. |
| ≥ 1440 px          | Contenido con `max-w-screen-xl` (1200–1280 px) centrado: no se estira.                                                                                     |

Reglas: un solo `AppLayout` que cambie entre `BottomNav` y `SideNav` según el breakpoint; grids con `grid-cols-1 md:grid-cols-2 lg:grid-cols-4`; formularios (nuevo movimiento) como pantalla completa en móvil y como **diálogo/panel lateral** en escritorio; tablas con scroll horizontal en móvil; soporte de teclado y foco visible (en PC se usa mouse/teclado); atajos opcionales (`N` = nuevo movimiento). La PWA también es instalable en Chrome/Edge de escritorio.

---

## 6. Fases de implementación

> Regla general para Claude Code: **una fase por sesión/PR**, con tests y sin pasar a la siguiente hasta cumplir los criterios. Leer siempre `CLAUDE.md` y `docs/SEGURIDAD.md`.

### Fase 0 — Preparación de cuentas (manual, ~1 h)

- Crear repositorio **privado** en GitHub. Activar _secret scanning_, _push protection_ y Dependabot.
- Crear proyecto Supabase (región más cercana: `us-east-1`). Guardar `SUPABASE_URL`, `anon key` y `project ref`. **Nunca** usar la `service_role` en el frontend.
- Crear proyecto en Vercel enlazado al repo. Variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- Instalar localmente: Node 22 LTS, pnpm, Supabase CLI, Docker (para `supabase start`).

### Fase 1 — Esqueleto del proyecto

**Entregables:** Vite + React + TS + Tailwind + shadcn/ui, ESLint + Prettier, Vitest, estructura de carpetas, `vite-plugin-pwa` con manifest e iconos, `vercel.json` con headers de seguridad, workflow de CI.
**Aceptación:** `pnpm build` sin errores; Lighthouse PWA "instalable"; headers CSP/HSTS visibles en el deploy.
**Prompt sugerido:**

```
Lee CLAUDE.md y docs/PLAN.md. Ejecuta la Fase 1: crea el esqueleto del proyecto con la estructura de carpetas de CLAUDE.md, Tailwind v4, shadcn/ui, vite-plugin-pwa (registerType 'prompt'), vercel.json con los headers de docs/SEGURIDAD.md §5, y un workflow de GitHub Actions que corra lint, typecheck, test y build. No agregues analítica ni librerías no listadas.
```

### Fase 2 — Base de datos y seguridad en Supabase

**Entregables:** migración `0001_init.sql` aplicada, RLS en todas las tablas, tests pgTAP de políticas, tipos TS generados (`supabase gen types`).
**Aceptación:** test que demuestra que un segundo usuario **no** puede leer ni escribir datos del primero; `anon` sin sesión no lee nada.
**Prompt sugerido:**

```
Ejecuta la Fase 2. Revisa supabase/migrations/0001_init.sql, corrígelo si algo no compila en Postgres 15+, aplícalo con supabase start, escribe tests pgTAP en supabase/tests que prueben aislamiento entre dos usuarios para cada tabla, y genera src/types/database.ts.
```

### Fase 3 — Autenticación

**Entregables:** login email+contraseña, **MFA TOTP obligatorio** (enrolamiento la primera vez), rutas protegidas exigiendo `aal2`, cierre de sesión que limpia caché y IndexedDB, bloqueo por inactividad (configurable, 5 min por defecto).
**Configuración manual en Supabase:** desactivar _Allow new users to sign up_ tras crear tu usuario; activar _Leaked password protection_ (solo plan Pro; en Free no está disponible, ver SEGURIDAD §2); contraseña mínima 12 caracteres; _redirect URLs_ solo tu dominio Vercel.
**Aceptación:** sin TOTP no se accede a datos (verificado también por RLS con `auth.jwt()->>'aal' = 'aal2'`).

### Fase 4 — Cuentas, categorías y movimientos

**Entregables:** CRUD de cuentas y categorías (con seeds por defecto), lista de movimientos con filtros y búsqueda, formulario de nuevo movimiento optimizado para móvil, transferencias entre cuentas, soporte CRC/USD.
**Aceptación:** registrar un gasto en ≤ 3 toques tras abrir la app; tests de componentes y de cálculos de montos.

### Fase 5 — Presupuestos

**Entregables:** presupuesto por categoría/mes, copiar mes anterior, vista `v_budget_progress`, barras de progreso con estados (ok < 80 %, alerta 80–100 %, excedido).
**Aceptación:** los totales coinciden con la suma de movimientos confirmados del mes (test).

### Fase 6 — Ahorros

**Entregables:** metas con monto objetivo, fecha, cuenta asociada, aportes/retiros, % de avance y aporte mensual sugerido.

### Fase 7 — Préstamos

**Entregables:** préstamos _debo_ / _me deben_, cálculo de cuota (sistema francés) y tabla de amortización, registro de pagos (capital/interés), saldo pendiente, próxima fecha de pago, opción de vincular un pago con un movimiento.
**Aceptación:** tests unitarios de amortización contra casos conocidos.

### Fase 8 — Inicio, Resumen (dashboard) y diseño de escritorio

**Entregables:**

- Pantalla **Resumen** según los mockups 10 (móvil) y 11 (laptop/PC): KPIs de presupuesto inicial / consumido / disponible (+ por día restante), gasto vs. mismo día del mes anterior, ranking horizontal de categorías (top 5 + "otras" en móvil, todas en escritorio), barras de 6 meses con línea de presupuesto y tooltip, tabla de presupuesto por categoría con estado (ícono + texto, no solo color), últimos movimientos, selector de mes y exportar CSV.
- Vistas/funciones SQL: `v_category_spend(month)`, `v_monthly_summary`, `v_budget_progress` (ya existen las dos últimas).
- `AppLayout` adaptable: `BottomNav` < 1024 px, `SideNav` ≥ 1024 px; revisar **todas** las pantallas en 390, 768, 1280 y 1920 px.
  **Aceptación:** totales del Resumen = suma de movimientos confirmados (test); sin scroll horizontal ni elementos deformados en 390/768/1280/1920 px (verificar con la skill `probar-pwa` y capturas de Playwright en esos anchos).

### Fase 9 — Importación desde Gmail

**Entregables:**

- Edge Function `ingest-receipt` (HMAC + timestamp, zod, idempotencia, reglas de comercio, rate limit simple por minuto).
- Secreto HMAC guardado en Supabase **secrets** (`supabase secrets set`) y en _Script Properties_ de Apps Script.
- `integraciones/gmail-apps-script/Code.gs` con parsers por remitente y modo `DRY_RUN`.
- Pantalla "Por revisar" y pantalla de reglas de comercio.
- Pantalla de integración en Ajustes: última sincronización, nº importados, botón para **rotar el secreto**.
  **Aceptación:** reenviar el mismo correo no duplica; firma inválida → 401; timestamp viejo → 401; correo desconocido → aparece en "Por revisar" sin cuerpo.
  **Prompt sugerido:**

```
Ejecuta la Fase 9. Implementa supabase/functions/ingest-receipt según docs/PLAN.md §3 y docs/SEGURIDAD.md §4, con tests Deno. Completa integraciones/gmail-apps-script/Code.gs: agrega un parser por cada ejemplo de correo que te pegaré (anonimizado), con tests de los regex. No guardes ni envíes el cuerpo del correo.
```

### Fase 10 — PWA, offline y pulido

**Entregables:** cola offline para movimientos nuevos (IndexedDB, se sincroniza al volver la conexión), aviso de nueva versión, modo oscuro, accesibilidad (contraste AA, tamaños táctiles ≥ 44 px), pruebas E2E con Playwright en viewport Android.

### Fase 11 — Operación

**Entregables:**

- Workflow **keep-alive** diario (consulta mínima a la BD) para evitar la pausa del plan Free.
- Workflow **backup semanal**: `pg_dump` → cifrado con `age` (clave pública en el repo, privada solo en tu equipo) → guardado como artifact privado o en un bucket. Probar restauración una vez.
- Checklist de seguridad de `docs/SEGURIDAD.md` revisado.
- (Opcional) Empaquetar como TWA con Bubblewrap para instalar desde Play Store.

---

## 7. Estructura del repositorio

```
finanzas-pwa/
├── CLAUDE.md
├── docs/
│   ├── PLAN.md
│   └── SEGURIDAD.md
├── src/
│   ├── app/            # router, providers, layout
│   ├── features/       # auth, transactions, budgets, savings, loans, review, settings
│   │   └── <feature>/  # components/, hooks/, api.ts, schema.ts, *.test.ts
│   ├── components/ui/  # shadcn
│   ├── lib/            # supabase.ts, money.ts, dates.ts, amortization.ts
│   └── types/database.ts
├── public/             # iconos PWA
├── supabase/
│   ├── migrations/
│   ├── functions/ingest-receipt/
│   ├── tests/          # pgTAP
│   └── seed.sql
├── integraciones/gmail-apps-script/Code.gs
├── .github/workflows/  # ci.yml, keepalive.yml, backup.yml
└── vercel.json
```

---

## 8. Riesgos y mitigaciones

| Riesgo                                 | Mitigación                                                                                       |
| -------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Pausa del proyecto Supabase Free       | Ingesta diaria + workflow keep-alive; si se pausa, se reactiva desde el panel sin perder datos.  |
| Pérdida de datos (sin backups en Free) | Backup cifrado semanal + exportación CSV desde la app.                                           |
| Cambio de formato en correos del banco | Parsers con tests y fallback a "Por revisar"; alerta si un remitente conocido falla 3 veces.     |
| Robo/pérdida del teléfono              | MFA, bloqueo por inactividad, mínima caché local, cerrar sesión remota desde Supabase.           |
| Fuga del secreto HMAC                  | Rotación desde Ajustes; el secreto solo permite **crear movimientos pendientes**, no leer datos. |
| Cambios de planes gratuitos            | Stack portable: frontend estático (Vercel ↔ Cloudflare Pages), Postgres estándar (exportable).   |

---

## 9. Próximos pasos

1. Completar la **Fase 0** (cuentas).
2. Copiar esta carpeta a la raíz del nuevo repo y abrir Claude Code ahí.
3. Ejecutar fase por fase con los prompts sugeridos.
4. Para la Fase 9, reunir 2–3 correos de ejemplo por remitente (anonimizando números de tarjeta y nombres).
