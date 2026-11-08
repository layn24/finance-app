-- 0010 — Compras en otra moneda (EUR, MXN…) desde Gmail.
--   La app solo lleva CRC/USD y el monto cobrado depende del tipo de cambio del banco, así que
--   el comprobante no crea un movimiento: queda en email_ingest_log (result = 'unparsed') con el
--   monto original como referencia, y el usuario escribe lo que le cobraron en "Por revisar".
--   Solo campos extraídos (nunca el cuerpo); el cliente sigue pudiendo actualizar solo
--   dismissed_at.

alter table public.email_ingest_log
  add column original_amount_minor bigint check (original_amount_minor > 0),
  add column original_currency text
    check (original_currency ~ '^[A-Z]{3}$' and original_currency not in ('CRC', 'USD')),
  add column merchant text check (char_length(merchant) <= 120),
  add column occurred_at timestamptz,
  add column card_last4 text check (card_last4 ~ '^[0-9]{4}$'),
  add constraint email_ingest_log_original_pair
    check ((original_amount_minor is null) = (original_currency is null));
