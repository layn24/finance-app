-- Fase 9: bitácora de ingesta (solo lectura + descartar), rate limit solo para service_role.
-- Datos ficticios. Usuario A = 1111..., usuario B = 2222...
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

insert into auth.users (id, aud, role, email) values
  ('11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'authenticated', 'authenticated', 'b@example.test');

-- La Edge Function (service_role) escribe en la bitácora
set local role service_role;
insert into public.email_ingest_log (id, user_id, message_id_hash, sender_domain, result, subject_hint)
overriding system value values
  (901, '11111111-1111-1111-1111-111111111111', repeat('a', 64), 'banco.example', 'unparsed', 'Comprobante de compra'),
  (902, '11111111-1111-1111-1111-111111111111', repeat('b', 64), 'banco.example', 'created', null);

select is(public.ingest_rate_hit(), 1, 'service_role cuenta la primera solicitud de la ventana');
select is(public.ingest_rate_hit(), 2, '… y la segunda');

select throws_ok($$
  insert into public.email_ingest_log (user_id, message_id_hash, result, subject_hint)
  values ('11111111-1111-1111-1111-111111111111', repeat('c', 64), 'unparsed', repeat('x', 81)) $$,
  '23514', null, 'la pista del asunto tiene máximo 80 caracteres');

-- 0010: compra en otra moneda (monto original solo como referencia)
select lives_ok($$
  insert into public.email_ingest_log (id, user_id, message_id_hash, sender_domain, result,
    original_amount_minor, original_currency, merchant, occurred_at, card_last4)
  overriding system value values (903, '11111111-1111-1111-1111-111111111111', repeat('e', 64),
    'banco.example', 'unparsed', 2500, 'EUR', 'TIENDA EJEMPLO', now(), '1234') $$,
  'la función guarda una compra en EUR con su monto original');
select throws_ok($$
  insert into public.email_ingest_log (user_id, message_id_hash, result, original_amount_minor, original_currency)
  values ('11111111-1111-1111-1111-111111111111', repeat('f', 64), 'unparsed', 2500, 'USD') $$,
  '23514', null, 'CRC/USD no son "otra moneda"');
select throws_ok($$
  insert into public.email_ingest_log (user_id, message_id_hash, result, original_amount_minor)
  values ('11111111-1111-1111-1111-111111111111', repeat('f', 64), 'unparsed', 2500) $$,
  '23514', null, 'monto original sin moneda no se permite');
select throws_ok($$
  insert into public.email_ingest_log (user_id, message_id_hash, result, card_last4)
  values ('11111111-1111-1111-1111-111111111111', repeat('f', 64), 'unparsed', '12a4') $$,
  '23514', null, 'últimos 4 deben ser 4 dígitos');
reset role;

-- A (aal2) puede descartar, pero nada más
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;

select lives_ok($$ update public.email_ingest_log set dismissed_at = now() where id = 901 $$,
  'A puede descartar un correo no reconocido');
select isnt((select dismissed_at from public.email_ingest_log where id = 901), null, 'quedó descartado');
select throws_ok($$ update public.email_ingest_log set result = 'created' where id = 902 $$,
  '42501', null, 'A no puede cambiar otras columnas de la bitácora');
select throws_ok($$ update public.email_ingest_log set original_amount_minor = 1 where id = 903 $$,
  '42501', null, 'A no puede cambiar el monto original');
select is((select original_currency from public.email_ingest_log where id = 903), 'EUR',
  'A ve la compra en otra moneda');
select throws_ok($$ insert into public.email_ingest_log (message_id_hash, result) values (repeat('d', 64), 'created') $$,
  '42501', null, 'A no puede escribir en la bitácora');
select throws_ok($$ delete from public.email_ingest_log where id = 902 $$,
  '42501', null, 'A no puede borrar de la bitácora');
select throws_ok($$ select public.ingest_rate_hit() $$, '42501', null,
  'authenticated no puede ejecutar el rate limit');
select throws_ok($$ select * from public.ingest_rate_limit $$, '42501', null,
  'authenticated no ve el contador');

-- B no puede descartar lo de A; A sin MFA tampoco
reset role;
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
update public.email_ingest_log set dismissed_at = null where id = 901;
reset role;
select isnt((select dismissed_at from public.email_ingest_log where id = 901), null,
  'B no pudo deshacer el descarte de A (RLS: 0 filas)');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
select is((select count(*)::int from public.email_ingest_log), 0, 'A sin MFA no ve la bitácora');

reset role;
set local role anon;
select throws_ok($$ select public.ingest_rate_hit() $$, '42501', null, 'anon no puede ejecutar el rate limit');

select * from finish();
rollback;
