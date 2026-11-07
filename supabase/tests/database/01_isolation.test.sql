-- Aislamiento entre usuarios: B (con MFA) no puede leer, modificar, borrar ni referenciar
-- datos de A; A sin MFA (aal1) no ve nada; anon no tiene acceso.
-- Datos ficticios. Usuario A = 1111..., usuario B = 2222...
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

-- ---------------------------------------------------------------------------
-- Usuarios (GoTrue inserta en auth.users; el trigger crea el perfil)
-- ---------------------------------------------------------------------------
insert into auth.users (id, aud, role, email) values
  ('11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'authenticated', 'authenticated', 'b@example.test');

select results_eq(
  $$ select count(*)::int from public.profiles
     where user_id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222') $$,
  array[2],
  'handle_new_user crea un perfil por usuario'
);

-- ---------------------------------------------------------------------------
-- A (aal2) crea un registro en cada tabla, pasando por RLS
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;

select lives_ok($$
  insert into public.accounts (id, name, kind) values
    ('aaaaaaaa-0000-0000-0000-000000000001', 'Cuenta A', 'checking'),
    ('aaaaaaaa-0000-0000-0000-000000000002', 'Efectivo A', 'cash');
  insert into public.categories (id, name) values ('aaaaaaaa-0000-0000-0000-000000000003', 'Comida');
  insert into public.transactions (id, kind, account_id, category_id, amount_minor, currency)
    values ('aaaaaaaa-0000-0000-0000-000000000004', 'expense',
            'aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000003', 150000, 'CRC');
  insert into public.budgets (id, category_id, month, amount_minor)
    values ('aaaaaaaa-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000003', '2026-11-01', 5000000);
  insert into public.savings_goals (id, name, target_minor, account_id)
    values ('aaaaaaaa-0000-0000-0000-000000000006', 'Viaje', 10000000, 'aaaaaaaa-0000-0000-0000-000000000001');
  insert into public.savings_movements (id, goal_id, amount_minor)
    values ('aaaaaaaa-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000006', 100000);
  insert into public.loans (id, direction, counterparty, principal_minor, start_date)
    values ('aaaaaaaa-0000-0000-0000-000000000008', 'lent', 'Persona X', 2000000, '2026-10-01');
  insert into public.loan_payments (id, loan_id, principal_minor)
    values ('aaaaaaaa-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000008', 500000);
  insert into public.merchant_rules (pattern, category_id) values ('SUPER', 'aaaaaaaa-0000-0000-0000-000000000003');
  insert into public.exchange_rates (day, usd_to_crc) values ('2026-11-01', 505.25);
  update public.profiles set display_name = 'A';
$$, 'A (aal2) puede crear datos en todas sus tablas');

select results_eq(
  $$ select user_id::text from public.accounts limit 1 $$,
  array['11111111-1111-1111-1111-111111111111'],
  'user_id se rellena con auth.uid() por defecto'
);

reset role;
-- El log de ingesta lo escribe la Edge Function (service_role); aquí, como postgres.
insert into public.email_ingest_log (user_id, message_id_hash, result, transaction_id)
values ('11111111-1111-1111-1111-111111111111', repeat('a', 64), 'created',
        'aaaaaaaa-0000-0000-0000-000000000004');

-- ---------------------------------------------------------------------------
-- B (aal2)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;

insert into public.accounts (id, name, kind) values ('bbbbbbbb-0000-0000-0000-000000000001', 'Cuenta B', 'cash');
insert into public.transactions (id, kind, account_id, amount_minor, currency)
  values ('bbbbbbbb-0000-0000-0000-000000000004', 'expense', 'bbbbbbbb-0000-0000-0000-000000000001', 1000, 'CRC');

-- Lectura
select is_empty(
  format('select 1 from public.%I where user_id <> %L', t, '22222222-2222-2222-2222-222222222222'),
  format('B no ve filas ajenas en %s', t))
from unnest(array['profiles','accounts','categories','transactions','budgets','savings_goals',
                  'savings_movements','loans','loan_payments','merchant_rules','email_ingest_log',
                  'exchange_rates','v_monthly_summary','v_budget_progress','v_loan_balance']) t;

select results_eq(
  $$ select count(*)::int from public.profiles $$, array[1], 'B solo ve su propio perfil');

-- Modificación y borrado
select is_empty(
  format('update public.%I set user_id = user_id where user_id <> auth.uid() returning 1', t),
  format('B no puede actualizar filas de A en %s', t))
from unnest(array['profiles','accounts','categories','transactions','budgets','savings_goals',
                  'savings_movements','loans','loan_payments','merchant_rules','exchange_rates']) t;

select is_empty(
  format('delete from public.%I where user_id <> auth.uid() returning 1', t),
  format('B no puede borrar filas de A en %s', t))
from unnest(array['profiles','accounts','categories','transactions','budgets','savings_goals',
                  'savings_movements','loans','loan_payments','merchant_rules','exchange_rates']) t;

select throws_ok(format('truncate public.%I cascade', t), '42501', null,
  format('B no puede hacer TRUNCATE en %s', t))
from unnest(array['profiles','accounts','categories','transactions','budgets','savings_goals',
                  'savings_movements','loans','loan_payments','merchant_rules','email_ingest_log',
                  'exchange_rates','ingest_rate_limit']) t;

-- Insertar filas a nombre de A
select throws_ok(sql, '42501', null, 'B no puede insertar a nombre de A: ' || tbl)
from (values
  ('accounts', $$ insert into public.accounts (user_id, name, kind) values ('11111111-1111-1111-1111-111111111111', 'x', 'cash') $$),
  ('categories', $$ insert into public.categories (user_id, name) values ('11111111-1111-1111-1111-111111111111', 'x') $$),
  ('transactions', $$ insert into public.transactions (user_id, kind, amount_minor, currency) values ('11111111-1111-1111-1111-111111111111', 'expense', 1, 'CRC') $$),
  ('loans', $$ insert into public.loans (user_id, direction, counterparty, principal_minor, start_date) values ('11111111-1111-1111-1111-111111111111', 'lent', 'x', 1, '2026-01-01') $$),
  ('exchange_rates', $$ insert into public.exchange_rates (user_id, day, usd_to_crc) values ('11111111-1111-1111-1111-111111111111', '2026-01-01', 500) $$),
  ('profiles', $$ insert into public.profiles (user_id) values ('11111111-1111-1111-1111-111111111111') $$)
) as v(tbl, sql);

-- Referenciar filas de A desde filas propias (FK compuestas): 23503
select throws_ok(sql, '23503', null, 'B no puede referenciar datos de A: ' || what)
from (values
  ('transactions.account_id', $$ insert into public.transactions (kind, account_id, amount_minor, currency) values ('expense', 'aaaaaaaa-0000-0000-0000-000000000001', 1, 'CRC') $$),
  ('transactions.to_account_id', $$ insert into public.transactions (kind, account_id, to_account_id, amount_minor, currency) values ('transfer', 'bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 1, 'CRC') $$),
  ('transactions.category_id', $$ insert into public.transactions (kind, category_id, amount_minor, currency) values ('expense', 'aaaaaaaa-0000-0000-0000-000000000003', 1, 'CRC') $$),
  ('transactions.loan_payment_id', $$ insert into public.transactions (kind, loan_payment_id, amount_minor, currency) values ('expense', 'aaaaaaaa-0000-0000-0000-000000000009', 1, 'CRC') $$),
  ('transactions.savings_movement_id', $$ insert into public.transactions (kind, savings_movement_id, amount_minor, currency) values ('expense', 'aaaaaaaa-0000-0000-0000-000000000007', 1, 'CRC') $$),
  ('update transactions.account_id', $$ update public.transactions set account_id = 'aaaaaaaa-0000-0000-0000-000000000001' where id = 'bbbbbbbb-0000-0000-0000-000000000004' $$),
  ('categories.parent_id', $$ insert into public.categories (name, parent_id) values ('x', 'aaaaaaaa-0000-0000-0000-000000000003') $$),
  ('budgets.category_id', $$ insert into public.budgets (category_id, month, amount_minor) values ('aaaaaaaa-0000-0000-0000-000000000003', '2026-11-01', 1) $$),
  ('savings_goals.account_id', $$ insert into public.savings_goals (name, target_minor, account_id) values ('x', 1, 'aaaaaaaa-0000-0000-0000-000000000001') $$),
  ('savings_movements.goal_id', $$ insert into public.savings_movements (goal_id, amount_minor) values ('aaaaaaaa-0000-0000-0000-000000000006', 1) $$),
  ('loan_payments.loan_id', $$ insert into public.loan_payments (loan_id, principal_minor) values ('aaaaaaaa-0000-0000-0000-000000000008', 1) $$),
  ('merchant_rules.category_id', $$ insert into public.merchant_rules (pattern, category_id) values ('xx', 'aaaaaaaa-0000-0000-0000-000000000003') $$),
  ('merchant_rules.account_id', $$ insert into public.merchant_rules (pattern, account_id) values ('xx', 'aaaaaaaa-0000-0000-0000-000000000001') $$)
) as v(what, sql);

-- El log de ingesta es de solo lectura para el cliente
select throws_ok(
  $$ insert into public.email_ingest_log (message_id_hash, result) values (repeat('b', 64), 'created') $$,
  '42501', null, 'authenticated no puede escribir en email_ingest_log');
select throws_ok(
  $$ select 1 from public.ingest_rate_limit $$,
  '42501', null, 'authenticated no puede leer ingest_rate_limit');

-- ---------------------------------------------------------------------------
-- A sigue con sus datos intactos y no puede reasignarlos a B
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', true);

select results_eq(
  $$ select (select count(*) from public.accounts)::int, (select count(*) from public.transactions)::int,
            (select count(*) from public.email_ingest_log)::int, (select display_name from public.profiles) $$,
  $$ values (2, 1, 1, 'A') $$,
  'los datos de A siguen intactos tras los intentos de B');

select throws_ok(
  $$ update public.accounts set user_id = '22222222-2222-2222-2222-222222222222' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  null, null, 'A no puede reasignar sus filas a B');

reset role;
select throws_ok(
  $$ update public.accounts set user_id = '22222222-2222-2222-2222-222222222222' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'P0001', 'user_id is immutable', 'user_id es inmutable incluso sin RLS');

-- ---------------------------------------------------------------------------
-- A sin MFA (aal1): no ve ni escribe nada
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;

select is_empty(format('select 1 from public.%I', t), format('A con aal1 no ve %s', t))
from unnest(array['profiles','accounts','categories','transactions','budgets','savings_goals',
                  'savings_movements','loans','loan_payments','merchant_rules','email_ingest_log',
                  'exchange_rates']) t;

select throws_ok(
  $$ insert into public.accounts (name, kind) values ('x', 'cash') $$,
  '42501', null, 'A con aal1 no puede insertar');

select is_empty(
  $$ update public.accounts set name = 'x' returning 1 $$, 'A con aal1 no puede actualizar');

-- ---------------------------------------------------------------------------
-- authenticated sin sub (token inválido/vacío)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal2"}', true);
select is_empty($$ select 1 from public.accounts $$, 'sin sub no se ve nada');

-- ---------------------------------------------------------------------------
-- anon (sin sesión): permiso denegado en todo
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;

select throws_ok(format('select 1 from public.%I', t), '42501', null, format('anon no puede leer %s', t))
from unnest(array['profiles','accounts','categories','transactions','budgets','savings_goals',
                  'savings_movements','loans','loan_payments','merchant_rules','email_ingest_log',
                  'exchange_rates','ingest_rate_limit','v_monthly_summary','v_budget_progress',
                  'v_loan_balance']) t;

select throws_ok(
  $$ insert into public.accounts (user_id, name, kind) values ('11111111-1111-1111-1111-111111111111', 'x', 'cash') $$,
  '42501', null, 'anon no puede insertar');

reset role;
select * from finish();
rollback;
