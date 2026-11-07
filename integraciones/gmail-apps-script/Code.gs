/**
 * Finanzas PWA — Importador de comprobantes desde Gmail (Google Apps Script)
 *
 * Corre en TU cuenta de Google. No se guarda ningún token de Gmail fuera de Google.
 * Solo envía campos extraídos (monto, comercio, fecha...) firmados con HMAC.
 *
 * Configuración (Project Settings → Script Properties):
 *   INGEST_URL     = https://<PROJECT_REF>.supabase.co/functions/v1/ingest-receipt
 *   INGEST_SECRET  = <32 bytes aleatorios en hex, el mismo que en `supabase secrets set INGEST_HMAC_SECRET`>
 *   DRY_RUN        = true | false   (true = solo registra en el log, no envía)
 *
 * Gmail: crea un filtro por remitente que aplique la etiqueta "finanzas/comprobantes".
 * Trigger: ejecuta `install()` una vez → crea un trigger cada 30 minutos.
 */

const LABEL_IN = 'finanzas/comprobantes';
const LABEL_DONE = 'finanzas/procesado';
const LABEL_ERR = 'finanzas/error';
const MAX_THREADS = 30;

/**
 * Parsers por remitente. Claude Code completará esta lista (Fase 9) con correos de ejemplo
 * anonimizados. Cada parser recibe el texto plano y devuelve los campos o null.
 */
const PARSERS = [
  {
    id: 'generic-amount-v1',
    match: (from) => true, // fallback: intenta encontrar un monto
    parse: (text, msg) => {
      const m = text.match(/(₡|CRC|\$|USD)\s?([0-9]{1,3}(?:[.,][0-9]{3})*(?:[.,][0-9]{2})?)/i);
      if (!m) return null;
      const currency = /₡|CRC/i.test(m[1]) ? 'CRC' : 'USD';
      return {
        amount_minor: toMinor(m[2]),
        currency,
        merchant: null,
        occurred_at: msg.getDate().toISOString(),
        card_last4: (text.match(/\*{2,}\s?(\d{4})|terminada en (\d{4})/i) || []).slice(1).find(Boolean) || null,
        kind: 'expense',
        confident: false,
      };
    },
  },
];

function install() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('run').timeBased().everyMinutes(30).create();
  [LABEL_IN, LABEL_DONE, LABEL_ERR].forEach((l) => GmailApp.getUserLabelByName(l) || GmailApp.createLabel(l));
}

function run() {
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty('INGEST_URL');
  const secret = props.getProperty('INGEST_SECRET');
  const dryRun = props.getProperty('DRY_RUN') !== 'false';
  if (!url || !secret) throw new Error('Faltan INGEST_URL / INGEST_SECRET');

  const done = GmailApp.getUserLabelByName(LABEL_DONE);
  const err = GmailApp.getUserLabelByName(LABEL_ERR);
  const threads = GmailApp.search(`label:${LABEL_IN} -label:${LABEL_DONE} newer_than:14d`, 0, MAX_THREADS);

  threads.forEach((thread) => {
    let ok = true;
    thread.getMessages().forEach((msg) => {
      try {
        const payload = buildPayload(msg);
        if (dryRun) {
          console.log('DRY_RUN', JSON.stringify(payload));
          return;
        }
        const res = send(url, secret, payload);
        if (res >= 400 && res !== 409) ok = false;
      } catch (e) {
        ok = false;
        console.error('Error procesando mensaje', e && e.message);
      }
    });
    if (!dryRun) (ok ? thread.addLabel(done) : thread.addLabel(err));
  });
}

function buildPayload(msg) {
  const from = msg.getFrom();
  const senderDomain = ((from.match(/@([^>\s]+)/) || [])[1] || 'unknown').toLowerCase();
  const messageId = msg.getHeader('Message-ID') || msg.getId();
  const text = msg.getPlainBody().slice(0, 20000); // nunca se envía; solo se analiza aquí

  let fields = null;
  let parserId = null;
  for (const p of PARSERS) {
    if (!p.match(from)) continue;
    fields = p.parse(text, msg);
    if (fields) { parserId = p.id; break; }
  }

  const base = {
    message_id_hash: sha256Hex(messageId),
    sender_domain: senderDomain,
    parser_id: parserId,
  };
  return fields ? Object.assign(base, fields) : Object.assign(base, { unparsed: true });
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

// --- utilidades ---
function toMinor(raw) {
  // "12.345,67" o "12,345.67" o "12345" → céntimos
  const s = raw.replace(/\s/g, '');
  const lastSep = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  const hasDecimals = lastSep > -1 && s.length - lastSep - 1 === 2;
  const intPart = (hasDecimals ? s.slice(0, lastSep) : s).replace(/[.,]/g, '');
  const dec = hasDecimals ? s.slice(lastSep + 1) : '00';
  return parseInt(intPart, 10) * 100 + parseInt(dec, 10);
}

function bytesToHex(bytes) {
  return bytes.map((b) => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
}
function sha256Hex(s) {
  return bytesToHex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
}
function hmacHex(key, s) {
  return bytesToHex(Utilities.computeHmacSha256Signature(s, key, Utilities.Charset.UTF_8));
}
