-- Fase 4: categorías sugeridas, coherencia de monedas, transferencias y saldos por cuenta.
-- Datos ficticios. Usuario A = 1111..., usuario B = 2222...
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

insert into auth.users (id, aud, role, email) values
  ('11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'authenticated', 'authenticated', 'b@example.test');

-- ---------------------------------------------------------------------------
-- Categorías sugeridas
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select public.seed_default_categories() $$, '42501', null,
  'anon no puede ejecutar seed_default_categories');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
select throws_ok($$ select public.seed_default_categories() $$, '42501', null,
  'sin MFA (aal1) no se pueden crear las categorías sugeridas');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;

select is(public.seed_default_categories(), 20, 'crea 20 categorías sugeridas');
select is(public.seed_default_categories(), 0, 'es idempotente');
select results_eq(
  $$ select kind::text, count(*)::int from public.categories group by kind order by kind $$,
  $$ values ('expense', 15), ('income', 5) $$,
  '15 de gasto y 5 de ingreso, del usuario A'
);

-- ---------------------------------------------------------------------------
-- Cuentas y monedas
-- ---------------------------------------------------------------------------
insert into public.accounts (id, name, kind, currency, opening_balance_minor) values
  ('aaaaaaaa-0000-0000-0000-0000000000c1', 'Débito ₡', 'checking', 'CRC', 10000000), -- ₡100 000
  ('aaaaaaaa-0000-0000-0000-0000000000c2', 'Efectivo ₡', 'cash', 'CRC', 0),
  ('aaaaaaaa-0000-0000-0000-0000000000d1', 'Ahorro $', 'savings', 'USD', 50000);      -- $500

select throws_ok($$
  insert into public.transactions (kind, account_id, amount_minor, currency)
  values ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', 100, 'USD') $$,
  '23514', null, 'la moneda del movimiento debe coincidir con la de la cuenta');

select throws_ok($$
  insert into public.transactions (kind, account_id, to_account_id, amount_minor, currency)
  values ('transfer', 'aaaaaaaa-0000-0000-0000-0000000000c1', 'aaaaaaaa-0000-0000-0000-0000000000d1', 520000, 'CRC') $$,
  '23514', null, 'transferencia entre monedas exige to_amount_minor');

select throws_ok($$
  insert into public.transactions (kind, account_id, amount_minor, currency, to_amount_minor)
  values ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', 100, 'CRC', 100) $$,
  '23514', null, 'to_amount_minor solo se permite en transferencias');

select lives_ok($$
  insert into public.transactions (kind, account_id, amount_minor, currency)
    values ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', 1500000, 'CRC');  -- -₡15 000
  insert into public.transactions (kind, account_id, amount_minor, currency)
    values ('income',  'aaaaaaaa-0000-0000-0000-0000000000c1', 50000000, 'CRC'); -- +₡500 000
  insert into public.transactions (kind, account_id, to_account_id, amount_minor, currency, to_amount_minor)
    values ('transfer', 'aaaaaaaa-0000-0000-0000-0000000000c1', 'aaaaaaaa-0000-0000-0000-0000000000c2', 2000000, 'CRC', 999); -- ₡20 000
  insert into public.transactions (kind, account_id, to_account_id, amount_minor, currency, to_amount_minor)
    values ('transfer', 'aaaaaaaa-0000-0000-0000-0000000000c1', 'aaaaaaaa-0000-0000-0000-0000000000d1', 5200000, 'CRC', 10000); -- ₡52 000 → $100
  insert into public.transactions (kind, account_id, amount_minor, currency, status)
    values ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', 7777, 'CRC', 'pending_review');
$$, 'movimientos válidos (gasto, ingreso, transferencias y uno pendiente)');

select is(
  (select to_amount_minor from public.transactions
   where to_account_id = 'aaaaaaaa-0000-0000-0000-0000000000c2'),
  null::bigint,
  'transferencia en la misma moneda ignora to_amount_minor'
);

select results_eq(
  $$ select account_id::text, balance_minor from public.v_account_balances order by account_id $$,
  $$ values ('aaaaaaaa-0000-0000-0000-0000000000c1', 10000000::bigint - 1500000 + 50000000 - 2000000 - 5200000),
            ('aaaaaaaa-0000-0000-0000-0000000000c2', 2000000::bigint),
            ('aaaaaaaa-0000-0000-0000-0000000000d1', 60000::bigint) $$,
  'saldos: apertura ± movimientos confirmados; los pendientes no cuentan'
);

select throws_ok($$
  update public.accounts set currency = 'USD' where id = 'aaaaaaaa-0000-0000-0000-0000000000c1' $$,
  '23514', null, 'no se puede cambiar la moneda de una cuenta con movimientos');

select lives_ok($$
  insert into public.accounts (id, name, kind, currency) values ('aaaaaaaa-0000-0000-0000-0000000000e1', 'Nueva', 'cash', 'CRC');
  update public.accounts set currency = 'USD' where id = 'aaaaaaaa-0000-0000-0000-0000000000e1';
$$, 'una cuenta sin movimientos sí puede cambiar de moneda');

select throws_ok($$
  delete from public.accounts where id = 'aaaaaaaa-0000-0000-0000-0000000000c2' $$,
  '23503', null, 'no se puede borrar una cuenta con movimientos (se archiva)');

-- ---------------------------------------------------------------------------
-- Aislamiento: B no ve saldos ni categorías de A
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;

select is((select count(*)::int from public.v_account_balances), 0, 'B no ve saldos de A');
select is(public.seed_default_categories(), 20, 'B obtiene sus propias categorías sugeridas');
select is((select count(*)::int from public.categories), 20, 'B solo ve sus 20 categorías');

select * from finish();
rollback;
