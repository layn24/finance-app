-- Movimientos recurrentes (0013): calendario sin arrastre de día, generación idempotente,
-- aislamiento por usuario (RLS + aal2), cron diario y validaciones. Datos ficticios.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

insert into auth.users (id, aud, role, email) values
  ('11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'authenticated', 'authenticated', 'b@example.test');
insert into public.accounts (id, user_id, name, kind, currency) values
  ('aaaaaaaa-0000-0000-0000-0000000000a1', '11111111-1111-1111-1111-111111111111', 'Débito A', 'checking', 'CRC'),
  ('aaaaaaaa-0000-0000-0000-0000000000a2', '11111111-1111-1111-1111-111111111111', 'Dólares A', 'checking', 'USD'),
  ('bbbbbbbb-0000-0000-0000-0000000000a1', '22222222-2222-2222-2222-222222222222', 'Débito B', 'checking', 'CRC');

create temp table cr (today date) on commit drop;
insert into cr values ((now() at time zone 'America/Costa_Rica')::date);
grant select on cr to authenticated;

-- Calendario mensual desde el 31: 28 feb y de vuelta al 31 (sin arrastre).
insert into public.recurring_transactions (id, user_id, kind, account_id, amount_minor, currency, start_date, active)
values ('aaaaaaaa-0000-0000-0000-00000000aa01', '11111111-1111-1111-1111-111111111111', 'expense',
        'aaaaaaaa-0000-0000-0000-0000000000a1', 100, 'CRC', '2027-01-31', false);
select is((select next_date from public.recurring_transactions where id = 'aaaaaaaa-0000-0000-0000-00000000aa01'),
  '2027-01-31'::date, 'la primera fecha es la de inicio');
update public.recurring_transactions set occurrences = 1 where id = 'aaaaaaaa-0000-0000-0000-00000000aa01';
select is((select next_date from public.recurring_transactions where id = 'aaaaaaaa-0000-0000-0000-00000000aa01'),
  '2027-02-28'::date, '31 ene + 1 mes = 28 feb');
update public.recurring_transactions set occurrences = 2 where id = 'aaaaaaaa-0000-0000-0000-00000000aa01';
select is((select next_date from public.recurring_transactions where id = 'aaaaaaaa-0000-0000-0000-00000000aa01'),
  '2027-03-31'::date, 'y vuelve al 31 en marzo (no arrastra el 28)');
update public.recurring_transactions set start_date = '2027-02-01' where id = 'aaaaaaaa-0000-0000-0000-00000000aa01';
select is((select occurrences from public.recurring_transactions where id = 'aaaaaaaa-0000-0000-0000-00000000aa01'),
  0, 'cambiar la fecha de inicio reinicia el calendario');

-- Plantillas que ya tocan.
insert into public.recurring_transactions
  (id, user_id, kind, account_id, amount_minor, currency, merchant, frequency, start_date, end_date, auto_confirm, active)
select v.id::uuid, v.uid::uuid, v.kind::tx_kind, v.acc::uuid, v.amt, 'CRC', v.merchant,
       v.freq::recurrence_freq, v.start, v.finish, v.auto, v.active
from cr, lateral (values
  -- A: alquiler mensual desde hace 2 meses → 3 movimientos "Por revisar"
  ('aaaaaaaa-0000-0000-0000-00000000aa02', '11111111-1111-1111-1111-111111111111', 'expense',
   'aaaaaaaa-0000-0000-0000-0000000000a1', 25000000::bigint, 'Alquiler', 'monthly',
   (cr.today - interval '2 months')::date, null::date, false, true),
  -- A: salario automático desde hoy → 1 confirmado
  ('aaaaaaaa-0000-0000-0000-00000000aa03', '11111111-1111-1111-1111-111111111111', 'income',
   'aaaaaaaa-0000-0000-0000-0000000000a1', 80000000, 'Salario', 'monthly', cr.today, null, true, true),
  -- A: semanal que terminó hace 10 días → 2 movimientos y queda inactiva
  ('aaaaaaaa-0000-0000-0000-00000000aa04', '11111111-1111-1111-1111-111111111111', 'expense',
   'aaaaaaaa-0000-0000-0000-0000000000a1', 500000, 'Feria', 'weekly',
   cr.today - 21, cr.today - 10, true, true),
  -- A: pausada → nada
  ('aaaaaaaa-0000-0000-0000-00000000aa05', '11111111-1111-1111-1111-111111111111', 'expense',
   'aaaaaaaa-0000-0000-0000-0000000000a1', 700000, 'Gimnasio', 'monthly', cr.today - 40, null, true, false),
  -- A: futura → nada
  ('aaaaaaaa-0000-0000-0000-00000000aa06', '11111111-1111-1111-1111-111111111111', 'expense',
   'aaaaaaaa-0000-0000-0000-0000000000a1', 900000, 'Seguro', 'yearly', cr.today + 1, null, true, true),
  -- B: vence hoy
  ('bbbbbbbb-0000-0000-0000-00000000bb01', '22222222-2222-2222-2222-222222222222', 'expense',
   'bbbbbbbb-0000-0000-0000-0000000000a1', 1000000, 'Internet', 'monthly', cr.today, null, false, true)
) as v(id, uid, kind, acc, amt, merchant, freq, start, finish, auto, active);

create function pg_temp.as_user(p_uid uuid, p_aal text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object(
    'sub', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;
grant execute on function pg_temp.as_user(uuid, text) to authenticated;

set local role authenticated;

select pg_temp.as_user('11111111-1111-1111-1111-111111111111', 'aal1');
select is(public.generate_recurring_transactions(), 0, 'aal1: RLS oculta las plantillas, no genera nada');

select pg_temp.as_user('11111111-1111-1111-1111-111111111111', 'aal2');
select is(public.generate_recurring_transactions(), 6, 'A genera solo lo suyo que ya tocaba (3 + 1 + 2)');
select is(public.generate_recurring_transactions(), 0, 'una segunda ejecución no duplica');

select results_eq(
  $$ select t.occurred_at::date, t.status::text, t.source::text
     from public.transactions t
     where t.recurring_id = 'aaaaaaaa-0000-0000-0000-00000000aa02' order by 1 $$,
  $$ select d::date, 'pending_review', 'recurring'
     from cr, generate_series(0, 2) as g(n),
          lateral (select (cr.today - interval '2 months' + n * interval '1 month')::date as d) x
     order by 1 $$,
  'alquiler: un movimiento por mes, en "Por revisar", marcado como recurrente');
select is((select (occurred_at at time zone 'America/Costa_Rica')::time from public.transactions
           where recurring_id = 'aaaaaaaa-0000-0000-0000-00000000aa03'),
  '12:00'::time, 'a mediodía de Costa Rica (el día no cambia por la zona horaria)');
select is((select status::text from public.transactions
           where recurring_id = 'aaaaaaaa-0000-0000-0000-00000000aa03'),
  'confirmed', 'automático → confirmado');
select is((select next_date > cr.today from public.recurring_transactions, cr
           where id = 'aaaaaaaa-0000-0000-0000-00000000aa02'),
  true, 'la próxima fecha queda en el futuro');
select is((select active from public.recurring_transactions where id = 'aaaaaaaa-0000-0000-0000-00000000aa04'),
  false, 'la que pasó su fecha final queda inactiva');
select is((select count(*)::int from public.transactions
           where recurring_id in ('aaaaaaaa-0000-0000-0000-00000000aa05', 'aaaaaaaa-0000-0000-0000-00000000aa06')),
  0, 'pausadas y futuras no generan');

select throws_ok(
  $$ insert into public.recurring_transactions (kind, account_id, amount_minor, currency, start_date)
     values ('expense', 'aaaaaaaa-0000-0000-0000-0000000000a2', 100, 'CRC', current_date) $$,
  '23514', null, 'la moneda debe ser la de la cuenta');
select throws_ok(
  $$ insert into public.recurring_transactions (kind, account_id, amount_minor, currency, start_date)
     values ('transfer', 'aaaaaaaa-0000-0000-0000-0000000000a1', 100, 'CRC', current_date) $$,
  '23514', null, 'solo gastos e ingresos');
select throws_ok(
  $$ insert into public.recurring_transactions (kind, account_id, amount_minor, currency, start_date)
     values ('expense', 'bbbbbbbb-0000-0000-0000-0000000000a1', 100, 'CRC', current_date) $$,
  null, null, 'A no puede usar la cuenta de B');
select is((select count(*)::int from public.recurring_transactions
           where user_id = '22222222-2222-2222-2222-222222222222'),
  0, 'A no ve las plantillas de B');

reset role;
select is((select count(*)::int from public.transactions
           where user_id = '22222222-2222-2222-2222-222222222222'),
  0, 'lo de B no se generó con la sesión de A');

-- pg_cron corre como postgres (BYPASSRLS): procesa a todos.
select is(public.generate_recurring_transactions(), 1, 'el job diario genera lo de B');
select is((select count(*)::int from cron.job where jobname = 'finanzas-recurring'
           and command = 'select public.generate_recurring_transactions()'), 1,
  'el job diario está programado');

-- Borrar la plantilla conserva los movimientos ya creados.
delete from public.recurring_transactions where id = 'aaaaaaaa-0000-0000-0000-00000000aa02';
select is((select count(*)::int from public.transactions
           where user_id = '11111111-1111-1111-1111-111111111111' and merchant = 'Alquiler'
             and recurring_id is null),
  3, 'borrar la plantilla deja sus movimientos (sin vínculo)');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok('select public.generate_recurring_transactions()', '42501', null,
  'anon no puede ejecutarla');

select * from finish();
rollback;
