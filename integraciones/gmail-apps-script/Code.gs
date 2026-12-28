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
const SENT_PREFIX = 'sent_'; // sent_<id del mensaje> = fecha del mensaje (ms)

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

// --- Fechas: los bancos escriben hora de Costa Rica (UTC-6, sin horario de verano) ---

function crIso(y, mo, d, h, mi, s) {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || s > 59) return null;
  return new Date(Date.UTC(y, mo - 1, d, h + 6, mi, s)).toISOString();
}

function to24(h, ampm) {
  if (!ampm) return h;
  return (h % 12) + (/^p/i.test(ampm) ? 12 : 0);
}

const AMPM = '(?:\\s*([ap])\\.?\\s?m\\b\\.?)?';

/**
 * "06/11/2026 12:50:06 p.m.", "5/11/2026 a las 3:08 PM", "6/11/2026 a las 19:6:50" (día/mes/año;
 * BAC a veces escribe los minutos sin cero a la izquierda).
 */
function parseDmyTime(text) {
  const m = String(text).match(
    new RegExp('(\\d{1,2})/(\\d{1,2})/(\\d{4})\\D{1,12}?(\\d{1,2}):(\\d{1,2})(?::(\\d{1,2}))?' + AMPM, 'i'),
  );
  if (!m) return null;
  return crIso(+m[3], +m[2], +m[1], to24(+m[4], m[7]), +m[5], +(m[6] || 0));
}

/** "2026-11-06 20:32:30.012" después de una etiqueta (p. ej. "Fecha de Pago:"). */
function parseIsoLocal(text, label) {
  const m = String(text).match(
    new RegExp(label + '\\s*:\\s*(\\d{4})-(\\d{2})-(\\d{2})[ T](\\d{1,2}):(\\d{2})(?::(\\d{2}))?', 'i'),
  );
  return m ? crIso(+m[1], +m[2], +m[3], +m[4], +m[5], +(m[6] || 0)) : null;
}

const MONTHS = {
  jan: 1, ene: 1, feb: 2, mar: 3, apr: 4, abr: 4, may: 5, jun: 6, jul: 7,
  aug: 8, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dec: 12, dic: 12,
};

/** "Fecha: Nov 4, 2026, 15:53" (mes en inglés o español). */
function parseMonthNameDate(text) {
  const m = String(text).match(
    new RegExp('Fecha\\s*:\\s*([a-z]{3})[a-z]*\\.?\\s+(\\d{1,2}),?\\s+(\\d{4}),?\\s+(\\d{1,2}):(\\d{2})' + AMPM, 'i'),
  );
  const mo = m && MONTHS[m[1].toLowerCase()];
  return mo ? crIso(+m[3], mo, +m[2], to24(+m[4], m[6]), +m[5], 0) : null;
}

// --- BAC Credomatic ---

const BAC_FROM = /baccredomatic/i;

/** "por un monto de 9,400.00 Colones" / "4.00 Dolares" / "2.00 USD". */
function extractWordAmount(text) {
  const m = String(text).match(/monto\s+de\s+([0-9](?:[0-9.,]*[0-9])?)\s+(d[oó]lares|colones|USD|CRC)\b/i);
  const amount = m && toMinor(m[1]);
  return amount ? { amount_minor: amount, currency: /^c/i.test(m[2]) ? 'CRC' : 'USD' } : null;
}

/** Últimos 4 de una cuenta "CR****************1234" (la de origen si está etiquetada). */
function extractCrAccountLast4(text) {
  const m =
    String(text).match(/Cuenta\s+origen\s*:?\s*CR[0-9X*]*?(\d{4})\b/i) ||
    String(text).match(/\bCR[0-9X*]{4,}?(\d{4})\b/i);
  return m ? m[1] : null;
}

/** "Monto: 2,656.01 CRC" (moneda después del número). */
function extractTrailingCurrency(text) {
  const m = String(text).match(/Monto\s*:\s*([0-9][0-9.,]*)\s*(CRC|USD)\b/i);
  const amount = m && toMinor(m[1]);
  return amount ? { amount_minor: amount, currency: m[2].toUpperCase() } : null;
}

/** "Monto: CRC .00 // USD 16.94" → la moneda que no está en cero (null si ambas en cero). */
function extractDualAmount(text) {
  const m = String(text).match(/Monto\s*:\s*CRC\s*([0-9.,]*)\s*\/\/\s*USD\s*([0-9.,]*)/i);
  if (!m) return null;
  const crc = toMinor(m[1]);
  if (crc) return { amount_minor: crc, currency: 'CRC' };
  const usd = toMinor(m[2]);
  return usd ? { amount_minor: usd, currency: 'USD' } : null;
}

const SYMBOL_CURRENCY = { '€': 'EUR', '£': 'GBP' };

/**
 * Monto en OTRA moneda (EUR, MXN, GBP…) en una línea "Monto…:": "EUR 25.00", "25,00 EUR", "€25".
 * La app solo lleva CRC/USD: esto va a "Por revisar" como referencia (centésimas de la unidad) y
 * el usuario escribe lo que le cobraron.
 */
function extractForeignAmount(text) {
  const lines = String(text).match(/Monto[^:\n\r]{0,20}:[^\n\r]*/gi) || [];
  const re = /\b([A-Z]{3})\s*([0-9][0-9.,]*)|([0-9][0-9.,]*)\s*([A-Z]{3})\b|([€£])\s*([0-9][0-9.,]*)/g;
  for (let i = 0; i < lines.length; i++) {
    let m;
    re.lastIndex = 0;
    while ((m = re.exec(lines[i])) !== null) {
      const code = m[1] || m[4] || SYMBOL_CURRENCY[m[5]];
      const amount = toMinor(m[2] || m[3] || m[6]);
      if (code && code !== 'CRC' && code !== 'USD' && amount) {
        return { original_amount_minor: amount, original_currency: code };
      }
    }
  }
  return null;
}

/** Campos comunes + el monto (CRC/USD) o, si no hay, el monto en otra moneda. */
function withAmount(amount, foreign, fields) {
  if (amount) return Object.assign({ amount_minor: amount.amount_minor, currency: amount.currency }, fields);
  if (foreign) return Object.assign({}, foreign, fields);
  return null;
}

/** Últimos 4 de una cuenta IBAN, enmascarada o no: "CR3901XXXXXXXXXXXX1234" → "1234". */
function extractIbanLast4(text) {
  const m = String(text).match(/IBAN\s+CR[0-9X*]+?(\d{4})\b/i);
  return m ? m[1] : null;
}

/** "Forma de Pago: ****1234", "MASTER: ****1234", "VISA: ****1234". */
function extractLabeledLast4(text, label) {
  const m = String(text).match(new RegExp(label + '\\s*:\\s*[*xX•]+\\s*(\\d{4})\\b', 'i'));
  return m ? m[1] : extractCardLast4(text);
}

/**
 * Parsers por remitente. Se prueban en orden; el primero que devuelve campos gana.
 * Agrega uno por banco/tienda con ejemplos ANONIMIZADOS (ver Code.test.ts).
 * Cada parser recibe (texto plano, fecha del correo) y devuelve los campos o null.
 */
const PARSERS = [
  {
    // SINPE recibido: "se acreditó en la cuenta IBAN…" o "recibió una transferencia SINPE…".
    id: 'bac-sinpe-recibir-v1',
    match: function (from) {
      return BAC_FROM.test(from);
    },
    parse: function (text, date) {
      if (!/SINPE/i.test(text) || !/(se\s+acredit[oó]|recibi[oó]\s+una\s+transferencia)/i.test(text)) {
        return null;
      }
      const amount = extractWordAmount(text);
      if (!amount) return null;
      const concept = ((text.match(
        /por\s+concepto(?:\s+de)?\s+(.+?)(?:\s*[.,]\s*(?:D[ií]a\s+y\s+hora|la\s+cual)|[\r\n]|$)/i,
      ) || [])[1] || '')
        .replace(/_+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      return {
        amount_minor: amount.amount_minor,
        currency: amount.currency,
        // Concepto solo si es texto (los numéricos son referencias, no sirven para reglas).
        merchant: /[a-záéíóúñ]{2}/i.test(concept) ? ('SINPE · ' + concept).slice(0, 120) : 'SINPE recibido',
        occurred_at: parseDmyTime(text) || date.toISOString(),
        card_last4: extractIbanLast4(text),
        kind: 'income',
      };
    },
  },
  {
    // Transferencia enviada (SINPE u otra): "se ha realizado una transferencia de su cuenta…",
    // "Tipo de movimiento: Débito". Mismo formato en USD y CRC.
    id: 'bac-transferencia-enviada-v1',
    match: function (from) {
      return BAC_FROM.test(from);
    },
    parse: function (text, date) {
      if (!/(realizado\s+una\s+transferencia\s+de\s+su\s+cuenta|ha\s+hecho\s+una\s+transferencia)/i.test(text)) {
        return null;
      }
      const amount =
        extractWordAmount(text) ||
        (function () {
          const m = text.match(/Monto\s*:?\s*([0-9](?:[0-9.,]*[0-9])?)\s*(USD|CRC)\b/i);
          const v = m && toMinor(m[1]);
          return v ? { amount_minor: v, currency: m[2].toUpperCase() } : null;
        })() ||
        extractAmount(text);
      if (!amount) return null;
      const credit = /Tipo\s+de\s+movimiento\s*:?\s*Cr[eé]dito/i.test(text);
      return {
        amount_minor: amount.amount_minor,
        currency: amount.currency,
        merchant: credit ? 'Transferencia recibida' : 'Transferencia enviada',
        occurred_at: parseDmyTime(text) || date.toISOString(),
        card_last4: extractCrAccountLast4(text),
        kind: credit ? 'income' : 'expense',
      };
    },
  },
  {
    // "Comprobante de Pago de Servicios" (Banca Móvil / en Línea).
    id: 'bac-pago-servicio-v1',
    match: function (from) {
      return BAC_FROM.test(from);
    },
    parse: function (text, date) {
      if (!/pago\s+de\s+servicio/i.test(text)) return null;
      const amount = extractTrailingCurrency(text) || extractAmount(text);
      if (!amount) return null;
      const service = (text.match(/pago\s+de\s+servicio\s+de\s+(.+?)\s+desde\b/i) || [])[1];
      return {
        amount_minor: amount.amount_minor,
        currency: amount.currency,
        merchant: service ? service.replace(/\s+/g, ' ').trim().slice(0, 120) : 'Pago de servicio',
        occurred_at: parseIsoLocal(text, 'Fecha\\s+de\\s+Pago') || date.toISOString(),
        card_last4: extractLabeledLast4(text, 'Forma\\s+de\\s+Pago'),
        kind: 'expense',
      };
    },
  },
  {
    // Compra con tarjeta: "Comercio:", "Tipo de Transacción: COMPRA", "Monto: CRC … // USD …".
    id: 'bac-tarjeta-v1',
    match: function (from) {
      return BAC_FROM.test(from);
    },
    parse: function (text, date) {
      const type = (text.match(/Tipo\s+de\s+Transacci[oó]n\s*:\s*([^\n\r]+)/i) || [])[1];
      if (!type || !/Comercio\s*:/i.test(text)) return null;
      // Primero CRC/USD; si ambos vienen en cero (o no hay), buscar otra moneda.
      const foreign = extractDualAmount(text) ? null : extractForeignAmount(text);
      const amount = foreign ? null : extractDualAmount(text) || extractAmount(text);
      return withAmount(amount, foreign, {
        merchant: extractMerchant(text),
        occurred_at: parseMonthNameDate(text) || parseDmyTime(text) || date.toISOString(),
        card_last4: extractLabeledLast4(text, '(?:MASTER(?:CARD)?|VISA|AMEX|Tarjeta)'),
        kind: /devoluci|revers/i.test(type) ? 'income' : 'expense',
      });
    },
  },
  {
    id: 'generic-amount-v1',
    match: function (_from) {
      return true; // respaldo: intenta encontrar un monto con moneda
    },
    parse: function (text, date) {
      const amount = extractAmount(text);
      return withAmount(amount, amount ? null : extractForeignAmount(text), {
        merchant: extractMerchant(text),
        occurred_at: date.toISOString(),
        card_last4: extractCardLast4(text),
        kind: detectKind(text),
      });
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
  // Se lleva la cuenta por MENSAJE, no por hilo: Gmail puede agrupar un comprobante nuevo en una
  // conversación ya procesada. Las etiquetas del hilo son solo informativas.
  const sentStore = PropertiesService.getUserProperties();
  const sent = loadSent(sentStore, cutoff);
  const pending = inbox
    .getThreads(0, MAX_THREADS)
    .filter(function (t) {
      return t.getLastMessageDate().getTime() >= cutoff;
    })
    .map(function (t) {
      // El límite de edad va también por mensaje: un hilo activo puede traer correos viejos que
      // el servidor ya olvidó (su bitácora dura 90 días) y se importarían otra vez.
      const messages = t.getMessages().filter(function (m) {
        return !(SENT_PREFIX + m.getId() in sent) && m.getDate().getTime() >= cutoff;
      });
      return { thread: t, messages: messages };
    })
    .filter(function (p) {
      return p.messages.length > 0;
    });
  const total = pending.reduce(function (n, p) {
    return n + p.messages.length;
  }, 0);
  console.log(
    'Correos por procesar en "' + LABEL_IN + '" (últimos ' + MAX_AGE_DAYS + ' días): ' + total +
      (dryRun ? ' — DRY_RUN activo: no se envía nada' : ''),
  );

  pending.forEach(function (p) {
    let ok = true;
    p.messages.forEach(function (msg) {
      try {
        const payload = buildPayload(msg);
        if (dryRun) {
          console.log('DRY_RUN', JSON.stringify(payload));
          return;
        }
        const code = send(url, secret, payload);
        // 201 creado · 202 por revisar (no reconocido / otra moneda) · 409 ya importado → todo bien
        if (code === 201 || code === 202 || code === 409) {
          sentStore.setProperty(SENT_PREFIX + msg.getId(), String(msg.getDate().getTime()));
        } else {
          ok = false;
          console.error('ingest-receipt respondió ' + code);
        }
      } catch (e) {
        ok = false;
        console.error('Error procesando mensaje', e && e.message);
      }
    });
    if (!dryRun) p.thread.addLabel(ok ? done : err);
  });
}

/**
 * Mensajes ya enviados. Viven en User Properties y no en Script Properties, que es donde se editan
 * a mano INGEST_SECRET y DRY_RUN. Olvida los que ya pasaron el límite de edad.
 */
function loadSent(store, cutoff) {
  const all = store.getProperties();
  const sent = {};
  Object.keys(all).forEach(function (key) {
    if (key.indexOf(SENT_PREFIX) !== 0) return;
    if (Number(all[key]) >= cutoff) sent[key] = true;
    else store.deleteProperty(key);
  });
  return sent;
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
    extractForeignAmount: extractForeignAmount,
    hmacHex: hmacHex,
  };
}
