# Seguridad y privacidad

> Modelo: **un solo usuario**, datos financieros sensibles. Objetivo: que aunque alguien obtenga la URL, la `anon key` o el teléfono desbloqueado por unos minutos, no pueda leer ni alterar tus datos.

## 1. Modelo de amenazas

| Amenaza                                   | Control principal                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------------------ |
| Alguien se registra en tu app y lee datos | Signups desactivados + RLS `user_id = auth.uid()` en todas las tablas                      |
| Robo de contraseña                        | MFA TOTP obligatorio (`aal2` exigido en RLS), contraseña larga y única (ver §2)          |
| Teléfono perdido/robado                   | Bloqueo por inactividad, PIN/biometría local, caché mínima, revocar sesiones               |
| XSS que robe la sesión                    | CSP estricta, sin `dangerouslySetInnerHTML`, dependencias auditadas                        |
| Endpoint de ingesta abusado               | HMAC + timestamp + idempotencia + rate limit; solo crea pendientes                         |
| Exposición de tu correo                   | Apps Script en tu cuenta; nunca se envía el cuerpo del correo; sin tokens OAuth en la nube |
| Fuga de secretos en el repo               | Repo privado, secret scanning + push protection, `.env*` en `.gitignore`, gitleaks en CI   |
| Pérdida de datos                          | Backup cifrado semanal + exportación CSV                                                   |
| Dependencia maliciosa                     | Lockfile, Dependabot, `pnpm audit` en CI, pocas dependencias                               |

## 2. Supabase

- **RLS habilitado y forzado en TODAS las tablas** (`alter table ... enable row level security; ... force row level security`).
- Políticas separadas por operación (`select/insert/update/delete`), todas con `user_id = (select auth.uid())` **y** `(auth.jwt()->>'aal') = 'aal2'`.
- `user_id` con `default auth.uid()` y no actualizable (trigger) para evitar reasignar filas.
- Vistas con `security_invoker = true` para que respeten RLS.
- Funciones `security definer` prohibidas salvo justificación; si existen, `set search_path = ''`.
- Revocar permisos de `anon` sobre todas las tablas del esquema `public`.
- Auth:
  - **Desactivar "Allow new users to sign up"** después de crear tu cuenta.
  - Contraseña ≥ 12 caracteres (mayúsculas, minúsculas y dígitos). _Leaked password protection_ **no está disponible en el plan Free** (requiere Pro): compensado con MFA obligatorio y usando una contraseña única generada por un gestor. Activarlo si algún día se pasa a Pro.
  - MFA TOTP habilitado; la app exige enrolar en el primer login.
  - JWT expiry 1 h (por defecto); _refresh token rotation_ activado; _reuse interval_ corto.
  - _Site URL_ y _Redirect URLs_ solo con tu dominio de Vercel (y `localhost` en dev).
- La **`service_role` key nunca** va al frontend ni al repo. Solo existe como secreto de Edge Functions (inyectado automáticamente) y en GitHub Secrets para backups.
- Revisar periódicamente el **Security Advisor** del panel de Supabase.

## 3. Frontend / PWA

- Solo la `anon key` en el cliente (es pública por diseño; la seguridad está en RLS).
- Sesión en `localStorage` (por defecto de supabase-js) **+** bloqueo por inactividad: al bloquear se oculta la UI y se exige PIN/biometría; tras N intentos fallidos se hace `signOut()`.
- Biometría vía **WebAuthn** (credencial de plataforma) solo como _desbloqueo local_, no reemplaza la sesión de Supabase.
- **Service worker:** cachear solo el _app shell_ (JS/CSS/iconos). **No** cachear respuestas de la API de Supabase. La cola offline de movimientos nuevos vive en IndexedDB y se borra al sincronizar y al cerrar sesión.
- Al cerrar sesión: `signOut({ scope: 'global' })`, `queryClient.clear()`, borrar IndexedDB y caches del SW con datos.
- Ocultar montos opcionalmente ("modo privado", toque para mostrar).
- Sin analítica, sin Sentry con datos, sin fuentes/CDN de terceros (fuentes autoalojadas).
- Validación con zod en cada formulario; nunca construir HTML con datos del usuario.

## 4. Ingesta de correo (Apps Script → Edge Function)

- Secreto HMAC de 32 bytes aleatorios. En Supabase: `supabase secrets set INGEST_HMAC_SECRET=...`. En Apps Script: _Project Settings → Script Properties_ (no en el código).
- Firma: `HMAC_SHA256(secret, X-Timestamp + "." + rawBody)` en hex; comparación en **tiempo constante**.
- Rechazar si `|now - X-Timestamp| > 300 s` (anti-replay).
- Idempotencia: `unique (user_id, message_id_hash)`; el `Message-ID` se envía **hasheado** (SHA-256).
- Payload validado con zod; tamaño máximo 4 KB; solo campos: `amount_minor, currency, merchant, occurred_at, card_last4, kind, sender_domain, message_id_hash, parser_id`.
- La función usa `service_role` internamente pero **solo** inserta en `transactions` (status `pending_review`) y `email_ingest_log` para el `OWNER_USER_ID` configurado como secreto.
- Rate limit: máx. 60 solicitudes / 10 min (contador en tabla); exceso → 429.
- `verify_jwt = false` solo en esta función (autentica por HMAC); el resto de funciones exigen JWT.
- Apps Script: scopes mínimos (`gmail.modify` para etiquetar y `script.external_request`), solo lee la etiqueta `finanzas/comprobantes`. Revisable/revocable en https://myaccount.google.com/permissions.
- **No usar LLMs externos** para parsear correos por defecto (enviaría datos a terceros). Si en el futuro se quiere, que sea opt-in y con datos ya anonimizados.

## 5. Headers HTTP (vercel.json)

```json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        {
          "key": "Content-Security-Policy",
          "value": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://<PROJECT_REF>.supabase.co wss://<PROJECT_REF>.supabase.co; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; upgrade-insecure-requests"
        },
        {
          "key": "Strict-Transport-Security",
          "value": "max-age=63072000; includeSubDomains; preload"
        },
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Referrer-Policy", "value": "no-referrer" },
        {
          "key": "Permissions-Policy",
          "value": "camera=(), microphone=(), geolocation=(), payment=(), usb=()"
        },
        { "key": "Cross-Origin-Opener-Policy", "value": "same-origin" },
        { "key": "X-Frame-Options", "value": "DENY" }
      ]
    },
    {
      "source": "/sw.js",
      "headers": [{ "key": "Cache-Control", "value": "no-cache" }]
    }
  ]
}
```

Añadir también `<meta name="robots" content="noindex,nofollow">` y `robots.txt` con `Disallow: /`.

## 6. Repositorio y CI

- Repo **privado**; _secret scanning_, _push protection_, Dependabot (npm + GitHub Actions).
- CI: `pnpm install --frozen-lockfile`, lint, typecheck, test, build, `pnpm audit --audit-level=high`, **gitleaks**, tests pgTAP de RLS.
- Acciones de terceros fijadas por SHA.
- Rama `main` protegida; deploy a producción solo desde `main`.

## 7. Backups

- Workflow semanal: `supabase db dump` (o `pg_dump` con la _connection string_ en GitHub Secrets) → `age -r <clave_pública>` → artifact con retención de 30 días.
- Clave privada `age` **solo en tu computadora** (y una copia offline).
- Probar restauración en un proyecto local (`supabase start`) al menos una vez.

## 8. Privacidad y tus datos

- Exportar todos los datos (CSV/JSON) desde Ajustes.
- Botón "Eliminar todos mis datos" (con doble confirmación + TOTP).
- No se guardan cuerpos de correos, ni números completos de tarjeta (solo últimos 4).
- Retención de `email_ingest_log`: 90 días (job programado con `pg_cron`).

## 9. Checklist antes de usar con datos reales

- [ ] Signups desactivados
- [ ] MFA obligatorio funcionando
- [ ] Tests RLS pasan (usuario B no ve datos de A; `anon` no ve nada)
- [ ] Security Advisor de Supabase sin alertas
- [ ] Headers verificados en https://securityheaders.com
- [ ] `service_role` no aparece en el bundle (`grep` sobre `dist/`)
- [ ] Ingesta: firma inválida → 401, replay → 401, duplicado → no inserta
- [ ] Backup generado y restauración probada
- [ ] Cerrar sesión borra caché local
