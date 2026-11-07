-- Fase 6: metas de ahorro, saldo nunca negativo, moneda y aislamiento.
-- Datos ficticios. Usuario A = 1111..., usuario B = 2222...
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

insert into auth.users (id, aud, role, email) values
  ('11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated', 'a@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'authenticated', 'authenticated', 'b@example.test');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;

insert into public.accounts (id, name, kind, currency) values
  ('aaaaaaaa-0000-0000-0000-0000000000c1', 'Ahorro ₡', 'savings', 'CRC'),
  ('aaaaaaaa-0000-0000-0000-0000000000d1', 'Ahorro $', 'savings', 'USD');

select throws_ok($$
  insert into public.savings_goals (name, target_minor, currency, account_id)
  values ('Viaje', 100000, 'USD', 'aaaaaaaa-0000-0000-0000-0000000000c1') $$,
  '23514', null, 'la moneda de la meta debe coincidir con la de su cuenta');

insert into public.savings_goals (id, name, target_minor, currency, account_id, target_date) values
  ('aaaaaaaa-0000-0000-0000-0000000000a1', 'Fondo de emergencia', 100000000, 'CRC', 'aaaaaaaa-0000-0000-0000-0000000000c1', '2027-06-30'),
  ('aaaaaaaa-0000-0000-0000-0000000000a2', 'Laptop', 150000, 'USD', null, null);

select lives_ok($$
  insert into public.savings_movements (id, goal_id, amount_minor) values
    ('aaaaaaaa-0000-0000-0000-0000000000e1', 'aaaaaaaa-0000-0000-0000-0000000000a1', 20000000),
    ('aaaaaaaa-0000-0000-0000-0000000000e2', 'aaaaaaaa-0000-0000-0000-0000000000a1', 15000000),
    ('aaaaaaaa-0000-0000-0000-0000000000e3', 'aaaaaaaa-0000-0000-0000-0000000000a1', -30000000) $$,
  'aportes (+20M, +15M) y un retiro (−30M) dentro de lo ahorrado');

select throws_ok($$
  insert into public.savings_movements (goal_id, amount_minor)
  values ('aaaaaaaa-0000-0000-0000-0000000000a1', -5000001) $$,
  '23514', null, 'no se puede retirar más de lo ahorrado');

select throws_ok($$
  update public.savings_movements set amount_minor = -40000000
  where id = 'aaaaaaaa-0000-0000-0000-0000000000e3' $$,
  '23514', null, 'editar un aporte no puede dejar la meta en negativo');

select throws_ok($$
  delete from public.savings_movements where id = 'aaaaaaaa-0000-0000-0000-0000000000e1' $$,
  '23514', null, 'borrar un aporte no puede dejar la meta en negativo');

select throws_ok($$
  insert into public.savings_movements (goal_id, amount_minor)
  values ('aaaaaaaa-0000-0000-0000-0000000000a2', -1) $$,
  '23514', null, 'una meta sin aportes no admite retiros');

select results_eq(
  $$ select goal_id::text, saved_minor from public.v_savings_progress order by goal_id $$,
  $$ values ('aaaaaaaa-0000-0000-0000-0000000000a1', 5000000::bigint),
            ('aaaaaaaa-0000-0000-0000-0000000000a2', 0::bigint) $$,
  'ahorrado = suma de aportes − retiros'
);

select lives_ok($$
  delete from public.savings_movements where id = 'aaaaaaaa-0000-0000-0000-0000000000e3';
  delete from public.savings_goals where id = 'aaaaaaaa-0000-0000-0000-0000000000a1';
$$, 'borrar un retiro y luego la meta completa (cascada) funciona');

-- Aislamiento
insert into public.savings_movements (goal_id, amount_minor)
  values ('aaaaaaaa-0000-0000-0000-0000000000a2', 5000);

reset role;
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
select is((select count(*)::int from public.v_savings_progress), 0, 'B no ve metas de A');
select throws_ok($$
  insert into public.savings_movements (goal_id, amount_minor)
  values ('aaaaaaaa-0000-0000-0000-0000000000a2', 1) $$,
  '23503', null, 'B no puede aportar a una meta de A');

reset role;
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
select is((select count(*)::int from public.v_savings_progress), 0, 'A sin MFA (aal1) no ve nada');

select * from finish();
rollback;
