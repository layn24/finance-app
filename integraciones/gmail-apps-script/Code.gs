/**
 * Finanzas PWA — Importador de comprobantes desde Gmail (Google Apps Script)
 *
 * Corre en TU cuenta de Google. No se guarda ningún token de Gmail fuera de Google.
 * Solo envía los campos extraídos (monto, comercio, fecha, últimos 4 dígitos...) firmados con
 * HMAC. El cuerpo del correo se analiza aquí y NUNCA se envía (docs/SEGURIDAD.md §4).
 *
 * Configuración (Project Settings → Script Properties):
 *   INGEST_URL     = https://<PROJECT_REF>.supabase.co/functions/v1/ingest-receipt
 *   INGEST_SECRET  = <el mismo valor que `supabase secrets set INGEST_HMAC_SECRET=...`>
 *   DRY_RUN        = true | false   (true = solo muestra en el registro lo que enviaría)
 *
 * Gmail: crea un filtro por remitente (tu banco, SINPE, tiendas…) que aplique la etiqueta
 * "finanzas/comprobantes". Luego ejecuta `install()` una vez → trigger cada 30 minutos.
 *
 * Tests: integraciones/gmail-apps-script/Code.test.ts (pnpm test) carga este archivo en Node.
 */

const LABEL_IN = 'finanzas/comprobantes';
const LABEL_DONE = 'finanzas/procesado';
const LABEL_ERR = 'finanzas/error';
const MAX_THREADS = 30;
const MAX_AGE_DAYS = 30; // la función acepta hasta 400 días; esto evita importar historial viejo
const SUBJECT_HINT_MAX = 80;

// ---------------------------------------------------------------------------
// Extracción (funciones puras: se prueban en Node)
// ---------------------------------------------------------------------------

/** Monto con moneda: "₡15 750,00", "CRC 15.750", "$19.99", "USD 1,234.56". */
const AMOUNT_RE =
  /(₡|CRC|\$|USD|US\$)\s?([0-9]{1,3}(?:[.,\s\u00a0][0-9]{3})*(?:[.,][0-9]{1,2})?|[0-9]+(?:[.,][0-9]{1,2})?)/i;

/**
 * Texto de monto → unidades mínimas (céntimos), sin floats. Misma regla que la app:
 * 1–2 dígitos después del último separador = decimales; grupos de 3 = miles.
 */
function toMinor(raw) {
  const s = String(raw).replace(/[\s\u00a0]/g, '');
  const lastSep = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  const decimals = lastSep > -1 ? s.length - lastSep - 1 : 0;
  const hasDecimals = decimals >= 1 && decimals <= 2;
  const intPart = (hasDecimals ? s.slice(0, lastSep) : s).replace(/[.,]/g, '');
  const dec = hasDecimals ? (s.slice(lastSep + 1) + '0').slice(0, 2) : '00';
  if (!/^\d+$/.test(intPart) || !/^\d{2}$/.test(dec)) return null;
  const value = parseInt(intPart, 10) * 100 + parseInt(dec, 10);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

function extractAmount(text) {
  const m = String(text).match(AMOUNT_RE);
  if (!m) return null;
  const amount = toMinor(m[2]);
  if (amount === null) return null;
  return { amount_minor: amount, currency: /₡|CRC/i.test(m[1]) ? 'CRC' : 'USD' };
}

/** "terminada en 1234", "****1234", "XXXX-1234", "tarjeta ...1234". */
function extractCardLast4(text) {
  const m = String(text).match(
    /(?:terminad[ao]\s+en|final(?:izada)?\s+en|[*xX•]{2,}[\s-]?|tarjeta\s*(?:n[°º.o]*\s*)?\.{2,})\s*(\d{4})\b/i,
  );
  return m ? m[1] : null;
}

/** "Comercio: AUTOMERCADO", "Establecimiento: …", "Lugar: …". */
function extractMerchant(text) {
  const m = String(text).match(/(?:comercio|establecimiento|lugar|merchant)\s*:\s*([^\n\r]{2,80})/i);
  return m ? m[1].trim().replace(/\s{2,}/g, ' ').slice(0, 120) : null;
}

/** Depósitos / abonos / transferencias recibidas son ingresos; lo demás, gastos. */
function detectKind(text) {
  return /(dep[oó]sito|abono|transferencia\s+recibida|le\s+han\s+(?:enviado|transferido)|recibiste)/i.test(text)
    ? 'income'
    : 'expense';
}

/**
 * Parsers por remitente. Se prueban en orden; el primero que devuelve campos gana.
 * Agrega uno por banco/tienda con ejemplos ANONIMIZADOS (ver Code.test.ts).
 * Cada parser recibe (texto plano, fecha del correo) y devuelve los campos o null.
 */
const PARSERS = [
  {
    id: 'generic-amount-v1',
    match: function (_from) {
      return true; // respaldo: intenta encontrar un monto con moneda
    },
    parse: function (text, date) {
      const amount = extractAmount(text);
      if (!amount) return null;
      return {
        amount_minor: amount.amount_minor,
        currency: amount.currency,
        merchant: extractMerchant(text),
        occurred_at: date.toISOString(),
        card_last4: extractCardLast4(text),
        kind: detectKind(text),
      };
    },
  },
];

/**
 * Lo único que sale de Google. Reconocido: campos extraídos. No reconocido: solo el dominio y
 * una pista del asunto (≤ 80 caracteres), para completarlo a mano en "Por revisar".
 */
function buildPayload(msg) {
  const from = msg.getFrom();
  const senderDomain = ((from.match(/@([^>\s]+)/) || [])[1] || 'unknown').toLowerCase();
  const messageId = msg.getHeader('Message-ID') || msg.getId();
  const text = msg.getPlainBody().slice(0, 20000); // se analiza aquí; nunca se envía

  let fields = null;
  let parserId = null;
  for (let i = 0; i < PARSERS.length; i++) {
    const p = PARSERS[i];
    if (!p.match(from)) continue;
    fields = p.parse(text, msg.getDate());
    if (fields) {
      parserId = p.id;
      break;
    }
  }

  const base = {
    message_id_hash: sha256Hex(messageId),
    sender_domain: senderDomain.replace(/[^a-z0-9.-]/g, '').slice(0, 120) || 'unknown',
    parser_id: parserId,
  };
  if (fields) return Object.assign(base, fields);
  const subject = (msg.getSubject() || '').replace(/\s+/g, ' ').trim();
  return Object.assign(base, { unparsed: true, subject_hint: subject.slice(0, SUBJECT_HINT_MAX) || null });
}

// ---------------------------------------------------------------------------
// Ejecución en Apps Script
// ---------------------------------------------------------------------------

function install() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('run').timeBased().everyMinutes(30).create();
  [LABEL_IN, LABEL_DONE, LABEL_ERR].forEach(ensureLabel);
  console.log('Listo: etiquetas creadas y "run" programado cada 30 minutos.');
}

function run() {
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty('INGEST_URL');
  const secret = props.getProperty('INGEST_SECRET');
  const dryRun = props.getProperty('DRY_RUN') !== 'false';
  if (!url || !secret) throw new Error('Faltan INGEST_URL / INGEST_SECRET en Script Properties');

  const inbox = GmailApp.getUserLabelByName(LABEL_IN);
  if (!inbox) {
    const similar = GmailApp.getUserLabels()
      .map(function (l) {
        return l.getName();
      })
      .filter(function (n) {
        return /finanzas/i.test(n);
      });
    throw new Error(
      'No existe la etiqueta "' + LABEL_IN + '" (exacta, en plural). Etiquetas parecidas: ' +
        (similar.length ? similar.join(', ') : 'ninguna') +
        '. Ejecuta install o renombra la etiqueta en Gmail.',
    );
  }
  const done = ensureLabel(LABEL_DONE);
  const err = ensureLabel(LABEL_ERR);
  const cutoff = Date.now() - MAX_AGE_DAYS * 86400000;
  const threads = inbox.getThreads(0, MAX_THREADS).filter(function (t) {
    const processed = t.getLabels().some(function (l) {
      return l.getName() === LABEL_DONE;
    });
    return !processed && t.getLastMessageDate().getTime() >= cutoff;
  });
  console.log(
    'Hilos por procesar en "' + LABEL_IN + '" (últimos ' + MAX_AGE_DAYS + ' días): ' + threads.length +
      (dryRun ? ' — DRY_RUN activo: no se envía nada' : ''),
  );

  threads.forEach(function (thread) {
    let ok = true;
    thread.getMessages().forEach(function (msg) {
      try {
        const payload = buildPayload(msg);
        if (dryRun) {
          console.log('DRY_RUN', JSON.stringify(payload));
          return;
        }
        const code = send(url, secret, payload);
        // 201 creado · 202 por revisar · 409 ya importado → todo bien
        if (!(code === 201 || code === 202 || code === 409)) {
          ok = false;
          console.error('ingest-receipt respondió ' + code);
        }
      } catch (e) {
        ok = false;
        console.error('Error procesando mensaje', e && e.message);
      }
    });
    if (!dryRun) thread.addLabel(ok ? done : err);
  });
}

function ensureLabel(name) {
  return GmailApp.getUserLabelByName(name) || GmailApp.createLabel(name);
}

function send(url, secret, payload) {
  const body = JSON.stringify(payload);
  const ts = Math.floor(Date.now() / 1000).toString();
  const sig = hmacHex(secret, ts + '.' + body);
  const res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: body,
    headers: { 'X-Timestamp': ts, 'X-Signature': sig },
    muteHttpExceptions: true,
  });
  return res.getResponseCode();
}

// --- utilidades criptográficas (Apps Script) ---
function bytesToHex(bytes) {
  return bytes
    .map(function (b) {
      return ('0' + (b & 0xff).toString(16)).slice(-2);
    })
    .join('');
}
function sha256Hex(s) {
  return bytesToHex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
}
function hmacHex(key, s) {
  return bytesToHex(Utilities.computeHmacSha256Signature(s, key, Utilities.Charset.UTF_8));
}

// Solo para los tests en Node; en Apps Script `module` no existe y esto no hace nada.
if (typeof module !== 'undefined') {
  module.exports = {
    PARSERS: PARSERS,
    buildPayload: buildPayload,
    toMinor: toMinor,
    extractAmount: extractAmount,
    extractCardLast4: extractCardLast4,
    extractMerchant: extractMerchant,
    detectKind: detectKind,
    hmacHex: hmacHex,
  };
}
