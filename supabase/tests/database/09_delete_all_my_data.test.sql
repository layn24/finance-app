-- "Eliminar todos mis datos" (0012): exige aal2 + TOTP reciente, borra solo lo del usuario que
-- llama, conserva su usuario de Auth y deja su perfil por defecto.
-- Datos ficticios. Usuario A = 1111..., usuario B = 2222...
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

insert into auth.users (id, aud, role, email) values
  ('11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'authenticated', 'authenticated', 'b@example.test');

-- Los mismos datos para A y B (como postgres: RLS no aplica al sembrar; los triggers sí).
create temp table seeded (uid uuid, p text) on commit drop;
insert into seeded values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa'),
  ('22222222-2222-2222-2222-222222222222', 'bbbbbbbb');

do $$
declare
  s record;
begin
  for s in select * from seeded loop
    update public.profiles set display_name = 'Prueba', auto_lock_minutes = 60 where user_id = s.uid;
    insert into public.accounts (id, user_id, name, kind, currency)
      values ((s.p || '-0000-0000-0000-0000000000a1')::uuid, s.uid, 'Débito', 'checking', 'CRC');
    insert into public.categories (id, user_id, name) values
      ((s.p || '-0000-0000-0000-0000000000c1')::uuid, s.uid, 'Comida');
    insert into public.categories (id, user_id, parent_id, name) values
      ((s.p || '-0000-0000-0000-0000000000c2')::uuid, s.uid, (s.p || '-0000-0000-0000-0000000000c1')::uuid, 'Súper');
    insert into public.budgets (user_id, category_id, month, amount_minor)
      values (s.uid, (s.p || '-0000-0000-0000-0000000000c1')::uuid, '2026-12-01', 10000000);
    insert into public.savings_goals (id, user_id, name, target_minor, account_id)
      values ((s.p || '-0000-0000-0000-0000000000e1')::uuid, s.uid, 'Viaje', 50000000,
              (s.p || '-0000-0000-0000-0000000000a1')::uuid);
    -- Aporte y retiro: borrar el aporte primero dejaría la meta en negativo.
    insert into public.savings_movements (user_id, goal_id, amount_minor) values
      (s.uid, (s.p || '-0000-0000-0000-0000000000e1')::uuid, 300000),
      (s.uid, (s.p || '-0000-0000-0000-0000000000e1')::uuid, -200000);
    insert into public.loans (id, user_id, direction, counterparty, principal_minor, start_date)
      values ((s.p || '-0000-0000-0000-0000000000f1')::uuid, s.uid, 'borrowed', 'Banco', 1000000, '2026-10-01');
    insert into public.loan_payments (id, user_id, loan_id, principal_minor)
      values ((s.p || '-0000-0000-0000-0000000000f2')::uuid, s.uid,
              (s.p || '-0000-0000-0000-0000000000f1')::uuid, 100000);
    insert into public.transactions (id, user_id, kind, account_id, category_id, amount_minor, currency, loan_payment_id)
      values ((s.p || '-0000-0000-0000-0000000000d1')::uuid, s.uid, 'expense',
              (s.p || '-0000-0000-0000-0000000000a1')::uuid, (s.p || '-0000-0000-0000-0000000000c2')::uuid,
              100000, 'CRC', (s.p || '-0000-0000-0000-0000000000f2')::uuid);
    insert into public.merchant_rules (user_id, pattern, category_id, account_id)
      values (s.uid, 'SUPER', (s.p || '-0000-0000-0000-0000000000c2')::uuid, (s.p || '-0000-0000-0000-0000000000a1')::uuid);
    insert into public.email_ingest_log (user_id, message_id_hash, result, transaction_id)
      values (s.uid, repeat('a', 64), 'created', (s.p || '-0000-0000-0000-0000000000d1')::uuid);
    insert into public.exchange_rates (user_id, day, usd_to_crc) values (s.uid, '2026-12-01', 505.1234);
    insert into public.recurring_transactions (user_id, kind, account_id, amount_minor, currency, start_date)
      values (s.uid, 'expense', (s.p || '-0000-0000-0000-0000000000a1')::uuid, 500000, 'CRC', '2030-01-01');
  end loop;
end $$;

-- Filas por usuario en cada tabla con datos del usuario.
create function pg_temp.rows_of(p_uid uuid) returns int language sql as $$
  select (select count(*) from public.accounts where user_id = p_uid)
       + (select count(*) from public.categories where user_id = p_uid)
       + (select count(*) from public.transactions where user_id = p_uid)
       + (select count(*) from public.budgets where user_id = p_uid)
       + (select count(*) from public.savings_goals where user_id = p_uid)
       + (select count(*) from public.savings_movements where user_id = p_uid)
       + (select count(*) from public.loans where user_id = p_uid)
       + (select count(*) from public.loan_payments where user_id = p_uid)
       + (select count(*) from public.merchant_rules where user_id = p_uid)
       + (select count(*) from public.email_ingest_log where user_id = p_uid)
       + (select count(*) from public.recurring_transactions where user_id = p_uid)
       + (select count(*) from public.exchange_rates where user_id = p_uid)
$$;
grant execute on function pg_temp.rows_of(uuid) to authenticated;

select is(pg_temp.rows_of('11111111-1111-1111-1111-111111111111'), 14, 'A tiene datos en todas las tablas');
select is(pg_temp.rows_of('22222222-2222-2222-2222-222222222222'), 14, 'B tiene datos en todas las tablas');

-- JWT de A con un `amr` dado (timestamps relativos a now()).
create function pg_temp.as_a(p_aal text, p_amr jsonb) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object(
    'sub', '11111111-1111-1111-1111-111111111111', 'role', 'authenticated',
    'aal', p_aal, 'amr', p_amr)::text, true);
$$;
create function pg_temp.amr(p_method text, p_age_seconds int) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object(
    'method', p_method, 'timestamp', extract(epoch from now())::bigint - p_age_seconds));
$$;
grant execute on function pg_temp.as_a(text, jsonb), pg_temp.amr(text, int) to authenticated;

set local role authenticated;

-- Rechazos (nada se borra)
select pg_temp.as_a('aal1', pg_temp.amr('password', 10));
select throws_ok('select public.delete_all_my_data()', '42501', null, 'aal1 → rechazado');

select pg_temp.as_a('aal2', '[]'::jsonb);
select throws_ok('select public.delete_all_my_data()', '42501', null, 'aal2 sin amr → rechazado');

select pg_temp.as_a('aal2', pg_temp.amr('totp', 301));
select throws_ok('select public.delete_all_my_data()', '42501', null, 'TOTP de hace más de 5 min → rechazado');

select pg_temp.as_a('aal2', pg_temp.amr('password', 5));
select throws_ok('select public.delete_all_my_data()', '42501', null, 'contraseña reciente no sirve: debe ser TOTP');

select pg_temp.as_a('aal2', '{"method":"totp"}'::jsonb);
select is(public.has_recent_totp(), false, 'amr que no es arreglo → sin TOTP reciente');

select pg_temp.as_a('aal2', jsonb_build_array(jsonb_build_object('method', 'totp', 'timestamp', 'x')));
select is(public.has_recent_totp(), false, 'timestamp no numérico → sin TOTP reciente');

reset role;
select is(pg_temp.rows_of('11111111-1111-1111-1111-111111111111'), 14, 'tras los rechazos A conserva todo');

-- anon no puede ejecutarla
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok('select public.delete_all_my_data()', '42501', null, 'anon no tiene permiso de ejecución');
reset role;

-- Éxito: TOTP verificado hace 1 minuto
set local role authenticated;
select pg_temp.as_a('aal2', pg_temp.amr('password', 3600) || pg_temp.amr('totp', 60));
select is(public.has_recent_totp(), true, 'TOTP de hace 1 min cuenta como reciente');
select lives_ok('select public.delete_all_my_data()', 'aal2 + TOTP reciente → borra');
select lives_ok('select public.delete_all_my_data()', 'repetirlo no falla (sin datos)');

reset role;
select is(pg_temp.rows_of('11111111-1111-1111-1111-111111111111'), 0, 'A ya no tiene filas en ninguna tabla');
select is(pg_temp.rows_of('22222222-2222-2222-2222-222222222222'), 14, 'B conserva todos sus datos');
select results_eq(
  $$ select display_name, auto_lock_minutes::int, base_currency::text from public.profiles
     where user_id = '11111111-1111-1111-1111-111111111111' $$,
  $$ values (null::text, 5, 'CRC') $$,
  'el perfil de A vuelve a los valores por defecto');
select is((select display_name from public.profiles where user_id = '22222222-2222-2222-2222-222222222222'),
  'Prueba', 'el perfil de B no cambia');
select ok(exists (select 1 from auth.users where id = '11111111-1111-1111-1111-111111111111'),
  'el usuario de Auth de A sigue existiendo (conserva su MFA)');

select * from finish();
rollback;
