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

Todo se hace en el navegador (GitHub y Supabase) y en **PowerShell** de Windows. Cada paso
dice dónde hacer clic y qué deberías ver al final.

### 1. Clave de cifrado (`age`)

1. Abre PowerShell **fuera** de la carpeta del proyecto (el repo es público):
   ```powershell
   cd $env:USERPROFILE\Documents
   scoop install rage
   rage-keygen -o finanzas-backup-key.txt
   ```
   Si PowerShell bloquea `scoop` ("running scripts is disabled"), usa `scoop.cmd install rage`
   o, una sola vez, `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
2. ✅ Debe verse una línea `Public key: age1pq1...` (clave post-cuántica, ~1960 caracteres;
   `rage` ≥ 0.13 la genera por defecto). CI la usa con `age` v1.4.0 (`backup.yml`); el `age`
   de `apt` en Ubuntu es demasiado viejo para ella.
3. Pega esa clave **pública** en `scripts/backup/age-recipients.txt` (una por línea, puede ir
   al repo) y haz commit + push.
4. Guarda `finanzas-backup-key.txt` (clave **privada**) en tu gestor de contraseñas **y** en
   una USB. Sin ella los respaldos no se pueden abrir. Nunca dentro de la carpeta del repo
   (está en `.gitignore` por si acaso).

### 2. Repo privado para los respaldos

1. Abre <https://github.com/new>.
2. **Repository name:** `finance-backups`.
3. Marca **Private** (no Public).
4. En **Initialize this repository with:** activa **Add a README file** (el workflow no
   puede clonar un repo vacío).
5. Botón verde **Create repository** (abajo).
6. ✅ Debe verse <https://github.com/layn24/finance-backups> con un candado 🔒 junto al nombre
   y un archivo `README.md`.

### 3. Deploy key (permiso de escritura solo sobre `finance-backups`)

**3a. Crear la clave** — en PowerShell, en una carpeta temporal (no en el repo):

```powershell
cd $env:TEMP
ssh-keygen -t ed25519 -C "finance-app backups" -f finance-backups-deploy
```

Cuando pida _passphrase_, presiona **Enter dos veces** sin escribir nada (Actions la usa
sin contraseña; en PowerShell 5.1 el `-N ""` no funciona porque descarta el argumento vacío).
✅ Se crean `finance-backups-deploy` (privada) y `finance-backups-deploy.pub` (pública).

**3b. Clave pública → repo `finance-backups`**

1. `Get-Content finance-backups-deploy.pub | Set-Clipboard` (copia al portapapeles).
2. Abre <https://github.com/layn24/finance-backups/settings/keys> (o: en el repo, pestaña
   **Settings** arriba a la derecha → menú izquierdo, sección _Security_ → **Deploy keys**).
3. Botón **Add deploy key** (arriba a la derecha).
4. **Title:** `finance-app backups` · **Key:** pega (Ctrl+V).
5. Marca **Allow write access** (sin esto el backup no puede subir el archivo).
6. Botón **Add key**. ✅ Aparece en la lista con la etiqueta _Read/write_.
7. **Verifica el par antes de seguir** (evita el error `Permission denied (publickey)` en
   Actions):
   ```powershell
   ssh-keygen -y -f finance-backups-deploy
   ssh -i finance-backups-deploy -o IdentitiesOnly=yes -T git@github.com
   ```
   ✅ El primero **no** pide passphrase (si la pide, la clave tiene contraseña y Actions no
   puede usarla: bórrala y vuelve a 3a). ✅ El segundo responde
   `Hi layn24/finance-backups! You've successfully authenticated…`.

**3c. Clave privada → secreto en `finance-app`**

1. `Get-Content finance-backups-deploy -Raw | Set-Clipboard` (justo antes de pegar: si
   copiaste otra cosa entremedio, el secreto queda mal y Actions da `Permission denied`).
2. Abre <https://github.com/layn24/finance-app/settings/secrets/actions> (o: repo
   `finance-app` → **Settings** → menú izquierdo, sección _Security_ → **Secrets and
   variables** → **Actions**).
3. Botón verde **New repository secret** (pestaña _Secrets_, no _Variables_).
4. **Name:** `BACKUP_DEPLOY_KEY` · **Secret:** pega todo, incluidas las líneas
   `-----BEGIN OPENSSH PRIVATE KEY-----` y `-----END OPENSSH PRIVATE KEY-----`.
5. Botón **Add secret**. ✅ `BACKUP_DEPLOY_KEY` aparece en _Repository secrets_.
6. Borra los dos archivos:
   ```powershell
   Remove-Item $env:TEMP\finance-backups-deploy, $env:TEMP\finance-backups-deploy.pub
   ```

### 4. Conexión a la base (`SUPABASE_DB_URL`)

**4a. Copiar la cadena de conexión**

1. Abre <https://supabase.com/dashboard/projects> y entra al proyecto de la app.
2. Botón **Connect** en la barra superior (junto al nombre del proyecto, arriba).
3. En la ventana, pestaña **Connection String**. Tipo: **URI**.
4. En **Method** elige **Session pooler** (puerto **5432**). No uses _Direct connection_
   (es solo IPv6 y Actions no la alcanza) ni _Transaction pooler_ (6543, no sirve para
   `pg_dump`).
5. Copia la cadena. Tiene esta forma:
   `postgresql://postgres.<ref>:[YOUR-PASSWORD]@aws-0-<región>.pooler.supabase.com:5432/postgres`
6. Reemplaza `[YOUR-PASSWORD]` (incluidos los corchetes) por la contraseña de la base.
   Si no la recuerdas: menú izquierdo **Project Settings** (engranaje, abajo) →
   **Database** → **Reset database password**. No afecta la app (usa la anon key).
   Si la contraseña tiene `@ : / ? # %`, cámbiala por una solo con letras y números, o
   esos caracteres rompen la URL.

**4b. Guardarla como secreto**

1. Abre <https://github.com/layn24/finance-app/settings/secrets/actions>.
2. **New repository secret** → **Name:** `SUPABASE_DB_URL` · **Secret:** la cadena completa.
3. **Add secret**. ✅ En _Repository secrets_ se ven `BACKUP_DEPLOY_KEY` y `SUPABASE_DB_URL`.

### 5. Probar

**5a. Keep-alive**

1. Abre <https://github.com/layn24/finance-app/actions/workflows/keepalive.yml> (o: pestaña
   **Actions** del repo → en el menú izquierdo, debajo de _All workflows_, clic en
   **Keep-alive**; si no se ve, clic en **Show more workflows…**).
2. A la derecha, encima de la lista de ejecuciones, aparece la franja _"This workflow has a
   workflow_dispatch event trigger."_ con el botón **Run workflow ▾** → clic → deja
   _Branch: main_ → botón verde **Run workflow**.
3. Recarga a los ~5 s: aparece una ejecución nueva. ✅ Termina con ✓ verde en < 1 min.
   Si sale ✗ roja, abre la ejecución → job **Query the database** y revisa el error (casi
   siempre la contraseña o el pooler equivocado en `SUPABASE_DB_URL`).

**5b. Backup**

1. Abre <https://github.com/layn24/finance-app/actions/workflows/backup.yml> y repite el
   paso 2 (**Run workflow ▾** → **Run workflow**).
2. ✅ Termina en verde en ~2–3 min.
3. Abre <https://github.com/layn24/finance-backups/tree/main/weekly>: ✅ debe haber
   `finanzas-AAAA-MM-DD.tar.gz.age` con la fecha de hoy.

> GitHub desactiva los workflows programados de un repo **público** tras 60 días sin
> commits (avisa por correo antes). Cualquier push los reactiva; también desde la página del
> workflow (paso 5a.1) con el botón **Enable workflow**.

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
