# Finanzas Personales PWA

Base del proyecto para una app personal de gastos, presupuestos, ahorros y préstamos, instalable en Android, con importación de comprobantes desde Gmail.

| Archivo                                   | Contenido                                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `docs/PLAN.md`                            | Arquitectura revisada, stack, modelo de datos, pantallas y **fases con prompts para Claude Code** |
| `docs/SEGURIDAD.md`                       | Modelo de amenazas, configuración de Supabase, headers, ingesta segura, checklist                 |
| `CLAUDE.md`                               | Reglas que Claude Code leerá automáticamente en este repo                                         |
| `supabase/migrations/0001_init.sql`       | Esquema inicial con RLS + MFA obligatorio (probado en Postgres 16)                                |
| `integraciones/gmail-apps-script/Code.gs` | Esqueleto del importador de Gmail (Apps Script en tu cuenta)                                      |

## Cómo empezar

1. Completa la **Fase 0** de `docs/PLAN.md` (GitHub privado, Supabase, Vercel).
2. Copia esta carpeta como raíz del repositorio.
3. Abre Claude Code en la carpeta y pide: _"Lee CLAUDE.md y docs/PLAN.md y ejecuta la Fase 1"_.
4. Avanza fase por fase.
