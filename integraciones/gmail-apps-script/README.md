# Importar comprobantes desde Gmail

Un Apps Script en **tu** cuenta de Google lee los correos de comprobantes, extrae monto,
comercio, fecha y últimos 4 dígitos, y los envía **firmados** a la Edge Function
`ingest-receipt`. El cuerpo del correo nunca sale de Google y no se guarda ningún token de
Gmail fuera de Google. Detalles de seguridad: `docs/SEGURIDAD.md` §4.

## 1. Publicar la función (una vez, en tu computadora)

En la carpeta del proyecto:

```sh
# Genera el secreto en la app: Ajustes → Gmail → «Generar secreto nuevo».
# Tu id de usuario: Supabase → Authentication → Users → tu usuario → User UID.
supabase secrets set INGEST_HMAC_SECRET=<secreto> OWNER_USER_ID=<tu user id>
supabase functions deploy ingest-receipt
```

`supabase/config.toml` ya trae `verify_jwt = false` solo para esta función (se autentica con
HMAC, no con sesión).

## 2. Gmail: filtro y etiqueta

1. Gmail → buscar por remitente (p. ej. `from:notificaciones@tubanco.com`) → **Crear filtro**.
2. **Aplicar la etiqueta** `finanzas/comprobantes` (créala si no existe). Repite por cada banco,
   SINPE o tienda.

## 3. Apps Script

1. <https://script.google.com> → **Nuevo proyecto** → pega el contenido de `Code.gs`.
2. **Project Settings → Script Properties**:

   | Propiedad       | Valor                                                              |
   | --------------- | ------------------------------------------------------------------ |
   | `INGEST_URL`    | `https://<PROJECT_REF>.supabase.co/functions/v1/ingest-receipt`    |
   | `INGEST_SECRET` | el mismo secreto del paso 1                                        |
   | `DRY_RUN`       | `true` (primero solo prueba)                                       |

3. Guarda el proyecto (Ctrl + S). En la barra de arriba del editor, junto a **Ejecutar** y
   **Depurar**, hay un menú desplegable con el nombre de una función: elige `install` y pulsa
   **Ejecutar**. Acepta los permisos (Gmail para leer/etiquetar, y conexiones externas; si sale
   «Google no verificó esta app», es tu propio script: **Configuración avanzada → Ir a…**).
   Crea las etiquetas y un disparador cada 30 minutos.
4. En el mismo desplegable elige `run` → **Ejecutar** y mira **Registro de ejecución**. La
   primera línea dice cuántos correos pendientes encontró en `finanzas/comprobantes` (últimos 30 días); con
   `DRY_RUN = true` luego muestra lo que enviaría (monto, comercio, fecha, últimos 4 dígitos —
   nunca el texto del correo). Si la etiqueta no existe con ese nombre exacto (en plural), el
   error lista las etiquetas parecidas que sí tienes.
5. Si se ve bien, cambia `DRY_RUN` a `false`. Los comprobantes aparecen en la app en
   **Por revisar**.

El script recuerda **cada correo** enviado, no la conversación: si Gmail agrupa un comprobante
nuevo en una conversación con la etiqueta `finanzas/procesado`, igual se importa. Las etiquetas
`finanzas/procesado` y `finanzas/error` son solo informativas.

## Actualizar el script

Cambiar `Code.gs` en el repositorio no actualiza tu cuenta de Google. Para actualizarlo:

1. <https://script.google.com> → abre tu proyecto → abre `Code.gs`.
2. Borra todo, pega el contenido nuevo de `Code.gs` y guarda (Ctrl + S). Las Script Properties y
   el disparador se conservan; no hace falta ejecutar `install` otra vez.
3. Opcional: elige `run` → **Ejecutar** para no esperar al disparador, y mira el registro.

La primera ejecución vuelve a enviar los correos de los últimos 30 días. El servidor reconoce los
que ya tenía y no los duplica; los que se habían saltado aparecen en **Por revisar**.

Los permisos se pueden revisar o revocar en <https://myaccount.google.com/permissions>.

## Agregar un parser para tu banco

El parser genérico busca un monto con moneda (₡ / CRC / $ / USD), los últimos 4 dígitos
(«terminada en 1234», «\*\*\*\*1234») y una línea «Comercio: …». Para un banco concreto se agrega
un parser en `PARSERS` (antes del genérico) con un ejemplo **anonimizado** y su test en
`Code.test.ts` (`pnpm test`).

## Compras en otra moneda

Si el correo trae el monto en otra moneda (EUR, MXN…), no se crea un movimiento: la compra
aparece en **Por revisar → Compras en otra moneda** con el monto original como referencia. Al
tocar **Registrar**, el formulario ya trae comercio, fecha, cuenta (por los últimos 4 dígitos) y
una nota; solo escribes el monto en ₡ o $ que te cobró el banco.

## Rotar el secreto

App → Ajustes → Gmail → «Generar secreto nuevo»: repite el `supabase secrets set …` y cambia
`INGEST_SECRET` en Script Properties. Mientras no coincidan, los envíos reciben 401 y los hilos
quedan con la etiqueta `finanzas/error`; esos correos se reintentan solos en cada ejecución.
