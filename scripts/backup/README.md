# Respaldo y keep-alive

- **Respaldo semanal** (`.github/workflows/backup.yml`, domingos 03:23 CR): `supabase db dump`
  (roles, esquema y datos de `public` + usuarios de `auth`, sin sesiones ni tokens) → `tar.gz`
  → cifrado con **age** → se sube al repo **privado** `layn24/finance-backups`
  (`weekly/`, se conservan los últimos 12). Nunca queda como artifact: este repo es público.
- **Keep-alive diario** (`.github/workflows/keepalive.yml`, 08:17 CR): una consulta mínima para
  que Supabase Free no pause el proyecto.
- **Retención diaria** (migración `0011`, `pg_cron` dentro de la base): borra la bitácora de
  correos de más de 90 días.

## Configuración (una vez)

### 1. Clave de cifrado (en tu computadora)

```sh
scoop install rage                      # implementación compatible de age (o: age)
rage-keygen -o finanzas-backup-key.txt  # imprime "Public key: age1..."
```

- Pega la **clave pública** (`age1...`) en `scripts/backup/age-recipients.txt` (es pública;
  puede ir al repo).
- Guarda `finanzas-backup-key.txt` (clave **privada**) en tu gestor de contraseñas **y** en
  una copia offline (USB). Sin ella los respaldos no se pueden abrir. Nunca al repo.

### 2. Repo privado para los respaldos

GitHub → New repository → `finance-backups`, **Private**, marca _Add a README_ (el workflow
no puede clonar un repo vacío).

### 3. Deploy key (permiso de escritura solo sobre ese repo)

```sh
ssh-keygen -t ed25519 -N "" -C "finance-app backups" -f finance-backups-deploy
```

- `finance-backups` → Settings → Deploy keys → Add: pega `finance-backups-deploy.pub`,
  marca **Allow write access**.
- `finance-app` → Settings → Secrets and variables → Actions → New secret
  `BACKUP_DEPLOY_KEY` = contenido de `finance-backups-deploy` (la privada). Luego borra
  ambos archivos de tu computadora.

### 4. Conexión a la base

Supabase → **Connect** → _Session pooler_ (puerto **5432**; el _transaction pooler_ 6543 no
sirve para `pg_dump`). Reemplaza `[YOUR-PASSWORD]` por la contraseña de la base (si no la
recuerdas: Project Settings → Database → Reset database password).

`finance-app` → Settings → Secrets → Actions → `SUPABASE_DB_URL` = esa cadena completa.

### 5. Probar

`finance-app` → Actions → **Keep-alive** → Run workflow (debe terminar en verde), y luego
**Backup** → Run workflow: en `finance-backups/weekly/` aparece `finanzas-AAAA-MM-DD.tar.gz.age`.

> GitHub desactiva los workflows programados de un repo **público** tras 60 días sin
> commits (avisa por correo antes). Cualquier push los reactiva; también se reactivan desde
> la pestaña Actions.

## Restaurar

### Prueba en local (sin tocar la nube)

Descarga un `.age` de `finance-backups` y, con `supabase start` corriendo:

```sh
AGE=rage bash scripts/backup/restore-local.sh finanzas-AAAA-MM-DD.tar.gz.age finanzas-backup-key.txt
```

Borra la base **local**, aplica las migraciones, carga los datos y muestra los conteos.
Probado en la Fase 11: conteos idénticos antes/después y el login (con MFA) sigue funcionando.

### Desastre: proyecto nuevo de Supabase

```sh
rage -d -i finanzas-backup-key.txt finanzas-AAAA-MM-DD.tar.gz.age | tar -xzf -
psql "<cadena del proyecto nuevo, session pooler>" --single-transaction -v ON_ERROR_STOP=1 \
  -f roles.sql -f schema.sql -c 'set session_replication_role = replica' -f data.sql
```

Después: actualizar `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` en Vercel (y el ref en la
CSP de `vercel.json`), `supabase link`, `supabase secrets set …` y
`supabase functions deploy ingest-receipt` (ver `integraciones/gmail-apps-script/README.md`).
