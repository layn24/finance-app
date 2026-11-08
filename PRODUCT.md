# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

PWA instalada en Android (Chrome) como uso principal; también se abre en tablet y escritorio. Mobile-first: 360–412 px de ancho, navegación inferior en teléfono.

## Users

Un solo usuario: el dueño de la app, en Costa Rica, que maneja sus propias finanzas en colones (CRC) y dólares (USD) con cuentas y tarjetas de BAC. No hay otros usuarios, roles ni registro público (signups desactivados).

Situaciones de uso, en orden de frecuencia (confirmadas):

1. **Justo después de pagar**: en la calle o en la tienda, con el teléfono en una mano; registrar el gasto en segundos.
2. **Ver cómo va el mes**: consultar balance, presupuestos y cuánto queda, sin registrar nada.
3. **Revisar "Por revisar"**: confirmar o corregir los movimientos que llegaron desde los comprobantes de Gmail.

La revisión a fondo (Resumen, gráficas, préstamos, metas) existe pero es menos frecuente.

## Product Purpose

Controlar gastos, ingresos, presupuestos, ahorros y préstamos personales sin hojas de cálculo. Para el usuario la app vale la pena si logra las cuatro cosas a la vez:

- **Registro sin esfuerzo**: anotar un gasto tan rápido que ninguno se pase.
- **Saber cuánto puede gastar**: cuánto queda este mes por categoría, antes de gastar.
- **Entender a dónde se va el dinero**: patrones y tendencias, y **qué se puede recortar**.
- **Avanzar en metas y deudas**: lo recortado alimenta las metas de ahorro y el pago de préstamos.

## Positioning

Una app hecha para una sola persona y su banco: importa los comprobantes de BAC desde la propia cuenta de Gmail (Google Apps Script, sin dar acceso al correo a terceros), entiende CRC y USD por cuenta sin mezclar saldos, y protege los datos con MFA obligatorio y RLS. Sin anuncios, sin analítica, costo $0.

## Operating Context

- Registro rápido: (+) → monto → categoría → Guardar (4 toques). Sin autofocus en el monto (el teclado movía la pantalla).
- Importación: Apps Script lee la etiqueta `finanzas/comprobantes` cada 15–30 min y envía solo los campos extraídos (firmados con HMAC) a la Edge Function `ingest-receipt`. Los no reconocidos quedan en "Por revisar".
- Sesión: inicio con contraseña + TOTP; bloqueo por inactividad con desbloqueo TOTP.
- Offline: la app abre sin señal y encola gastos manuales nuevos; no guarda datos financieros en disco.
- Exportación CSV desde el Resumen.

## Capabilities and Constraints

- Módulos: Inicio (balance del mes por moneda), Movimientos (búsqueda, filtros, borrado múltiple), Por revisar, Presupuestos (por categoría/mes/moneda, rollover de un mes, copiar mes anterior), Metas de ahorro (aportes/retiros como seguimiento, sin mover dinero), Préstamos (Debo / Me deben, cuota francesa, amortización, pagos vinculados), Resumen (KPIs, tendencia de 6 meses, ranking de categorías, CSV), Cuentas, Categorías, Ajustes (Gmail, bloqueo, tema).
- Monedas: CRC y USD; cada movimiento usa la moneda de su cuenta. Montos en enteros de unidad mínima; formato `es-CR`.
- Fechas en UTC, mostradas en `America/Costa_Rica`.
- Idioma de la UI: español de Costa Rica.
- Cada categoría tiene su propio color guardado en la base de datos (lo elige el usuario); el diseño debe convivir con esos colores.
- Seguridad (`docs/SEGURIDAD.md`): CSP estricta (`script-src 'self'`, sin CDNs, sin scripts inline), sin `dangerouslySetInnerHTML`, sin tracking, fuentes autoalojadas.
- Stack fijo (ver `CLAUDE.md`): React 19, Tailwind v4, shadcn/ui, lucide-react, Recharts (solo en el Resumen).
- El rediseño no cambia funcionalidad ni datos.

## Brand Commitments

Nombre: "Finanzas Personales" / "Finanzas" (el usuario no lo considera fijo). El usuario confirmó que **nada del aspecto actual es obligatorio**: nombre, tono y estilo pueden cambiar mientras la funcionalidad siga igual.

## Evidence on Hand

- Datos reales del usuario solo en producción; **nunca** usar correos, montos ni comercios reales en mockups, capturas, tests o el repo (repo público).
- Para diseñar: datos de demostración inventados en la base local (`supabase start`).

## Product Principles

1. **Lo frecuente, a un toque.** Registrar un gasto, ver cuánto queda y confirmar lo importado van primero; lo demás puede estar un nivel más abajo.
2. **Cada número responde "¿puedo gastar?"** Mostrar lo que queda y el estado del presupuesto antes que totales sin contexto.
3. **Mostrar dónde recortar.** Las vistas de análisis señalan las categorías que más pesan y conectan el ahorro con las metas y los préstamos.
4. **Una mano, en la calle.** Funciona con el pulgar, con mala señal y con poca atención.
5. **Privado por diseño.** Nada sale del dispositivo ni de Supabase; la seguridad nunca se sacrifica por comodidad.

## Accessibility & Inclusion

WCAG AA: contraste AA en claro y oscuro, objetivos táctiles ≥ 44 px, `aria-label` en botones de icono, estados con icono + texto (no solo color). Modo oscuro obligatorio. Auditoría automática con axe en los E2E.
