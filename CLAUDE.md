# CLAUDE.md — Finanzas Personales PWA

Instrucciones para Claude Code en este repositorio.

## Contexto

App personal (un solo usuario) de finanzas: gastos, ingresos, presupuestos, ahorros, préstamos e importación de comprobantes desde Gmail. PWA para Android. Ver `docs/PLAN.md` (fases) y `docs/SEGURIDAD.md` (reglas obligatorias).

## Continuidad entre sesiones (OBLIGATORIO)

- **Al iniciar cada sesión**, antes de cualquier otra cosa: leer `docs/PROGRESO.md` y resumir en 3–5 líneas dónde quedamos y cuál es el siguiente paso. Si algo de PROGRESO.md contradice el código actual, confiar en el código y corregir PROGRESO.md.
- **Actualizar `docs/PROGRESO.md`**: al terminar cada tarea relevante, al cerrar una fase, antes de un commit y cuando el usuario diga que va a cerrar la sesión. Si el usuario dice "guarda el progreso", actualizarlo de inmediato.
- Qué registrar: fase actual y su estado, tareas hechas / en curso / pendientes, decisiones tomadas (con el porqué), problemas abiertos y el **siguiente paso concreto**.
- Mantenerlo corto (< 150 líneas): mover lo antiguo a la sección "Historial" en una línea por fase terminada.
- **Nunca** escribir en PROGRESO.md secretos, keys, tokens, contraseñas, correos ni datos financieros reales.
- La memoria automática (`/memory`) es complementaria: preferencias y aprendizajes van ahí; el estado del proyecto va en PROGRESO.md.

## Stack

React 19 + Vite + TypeScript (strict) · Tailwind v4 + shadcn/ui + lucide-react · TanStack Query · react-hook-form + zod · Recharts · React Router · vite-plugin-pwa · Supabase (Postgres + RLS, Auth con MFA, Edge Functions en Deno) · Vercel · Vitest, Playwright, pgTAP · pnpm.

## Reglas

- Trabajar **una fase de `docs/PLAN.md` a la vez**; al terminar, listar qué criterios de aceptación se cumplen.
- Idioma de la UI: **español (Costa Rica)**. Código, nombres de variables y commits en inglés.
- Monedas: CRC y USD. Montos siempre en **enteros de unidad mínima** (`amount_minor: number`). Formatear con `Intl.NumberFormat('es-CR', { style: 'currency', currency })`. Nunca usar floats para dinero.
- Fechas: guardar en UTC (`timestamptz`), mostrar en `America/Costa_Rica`.
- Toda tabla nueva: `user_id uuid not null default auth.uid()`, RLS habilitado + forzado, políticas por operación con `aal2`, y test pgTAP.
- **Prohibido**: `service_role` en el frontend, `dangerouslySetInnerHTML`, analítica/tracking, CDNs de terceros, cachear respuestas de Supabase en el service worker, enviar cuerpos de correo al backend.
- No añadir dependencias fuera del stack sin justificarlo en el PR.
- Accesibilidad: objetivos táctiles ≥ 44 px, contraste AA, `aria-label` en botones de icono.
- Mobile-first: diseñar para 360–412 px de ancho; navegación inferior.

## Comandos

- `pnpm dev` · `pnpm build` · `pnpm test` · `pnpm lint` · `pnpm typecheck`
- `supabase start` · `supabase db reset` · `supabase test db` · `supabase gen types typescript --local > src/types/database.ts`
- `supabase functions serve ingest-receipt`
- `pnpm e2e` (Playwright, viewport Android; requiere `supabase start`)

## Herramientas

- MCP `playwright` (en `.mcp.json`): úsalo para probar la UI en viewport Android.
- Skill `probar-pwa` (`.claude/skills/probar-pwa`): ejecútala al terminar cada fase con cambios de UI.

## Diseño

Dirección «Billete de Sarchí» — **sistema completo en `DESIGN.md`** (tokens en `.impeccable/design.json`; contrato en `.impeccable/surfaces/src-app-applayout-tsx.md`): el mes se lee como un billete (lo que queda en grande sobre un campo verde / naranja / rojo carreta según el estado, siempre con icono + texto), pigmentos de carreta de Sarchí (negro carreta para la navegación, rojo carreta `#B42318` para (+) y estados vivos, amarillo Sarchí para filete y pestaña activa), categorías con su propio color, Bricolage Grotesque (números y títulos) + Atkinson Hyperlegible Next (texto), autoalojadas, números tabulares, modo oscuro con la misma prioridad. Sin gradientes, vidrio ni bordes laterales de color.
