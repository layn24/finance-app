-- Fase 5: v_budget_progress coincide con la suma de movimientos confirmados del mes.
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
  ('aaaaaaaa-0000-0000-0000-0000000000c1', 'Débito', 'checking', 'CRC'),
  ('aaaaaaaa-0000-0000-0000-0000000000c2', 'Efectivo', 'cash', 'CRC'),
  ('aaaaaaaa-0000-0000-0000-0000000000d1', 'Dólares', 'checking', 'USD');
insert into public.categories (id, name, kind) values
  ('aaaaaaaa-0000-0000-0000-00000000ca01', 'Súper', 'expense'),
  ('aaaaaaaa-0000-0000-0000-00000000ca02', 'Comidas', 'expense'),
  ('aaaaaaaa-0000-0000-0000-00000000ca03', 'Salario', 'income');

-- Presupuestos: octubre y noviembre 2026
insert into public.budgets (id, category_id, month, amount_minor, currency, rollover) values
  ('aaaaaaaa-0000-0000-0000-0000000000b0', 'aaaaaaaa-0000-0000-0000-00000000ca01', '2026-10-01', 10000000, 'CRC', false),
  ('aaaaaaaa-0000-0000-0000-0000000000b1', 'aaaaaaaa-0000-0000-0000-00000000ca01', '2026-11-01', 10000000, 'CRC', true),
  ('aaaaaaaa-0000-0000-0000-0000000000b2', 'aaaaaaaa-0000-0000-0000-00000000ca02', '2026-11-01', 5000000, 'CRC', true),
  ('aaaaaaaa-0000-0000-0000-0000000000b3', 'aaaaaaaa-0000-0000-0000-00000000ca01', '2026-11-01', 5000, 'USD', false);

insert into public.transactions (kind, account_id, to_account_id, category_id, amount_minor, currency, to_amount_minor, occurred_at, status) values
  -- Súper CRC noviembre: cuentan 3 000 000 + 1 500 000 (dos cuentas distintas)
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', null, 'aaaaaaaa-0000-0000-0000-00000000ca01', 3000000, 'CRC', null, '2026-11-05T15:00:00Z', 'confirmed'),
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c2', null, 'aaaaaaaa-0000-0000-0000-00000000ca01', 1500000, 'CRC', null, '2026-11-20T15:00:00Z', 'confirmed'),
  -- Borde de mes en hora CR: 2026-11-01 05:59 UTC = 31 oct 23:59 CR → octubre
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', null, 'aaaaaaaa-0000-0000-0000-00000000ca01', 2000000, 'CRC', null, '2026-11-01T05:59:00Z', 'confirmed'),
  -- 2026-12-01 05:00 UTC = 30 nov 23:00 CR → noviembre
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', null, 'aaaaaaaa-0000-0000-0000-00000000ca01', 700000, 'CRC', null, '2026-12-01T05:00:00Z', 'confirmed'),
  -- No cuentan: pendiente, descartado, diciembre CR, otra moneda (va al presupuesto USD)
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', null, 'aaaaaaaa-0000-0000-0000-00000000ca01', 999999, 'CRC', null, '2026-11-10T15:00:00Z', 'pending_review'),
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', null, 'aaaaaaaa-0000-0000-0000-00000000ca01', 888888, 'CRC', null, '2026-11-10T15:00:00Z', 'discarded'),
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', null, 'aaaaaaaa-0000-0000-0000-00000000ca01', 777777, 'CRC', null, '2026-12-01T06:00:00Z', 'confirmed'),
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000d1', null, 'aaaaaaaa-0000-0000-0000-00000000ca01', 4321, 'USD', null, '2026-11-12T15:00:00Z', 'confirmed'),
  -- Ingreso y transferencia no son gasto
  ('income', 'aaaaaaaa-0000-0000-0000-0000000000c1', null, 'aaaaaaaa-0000-0000-0000-00000000ca03', 50000000, 'CRC', null, '2026-11-15T15:00:00Z', 'confirmed'),
  ('transfer', 'aaaaaaaa-0000-0000-0000-0000000000c1', 'aaaaaaaa-0000-0000-0000-0000000000c2', null, 600000, 'CRC', null, '2026-11-16T15:00:00Z', 'confirmed'),
  -- Comidas: excede su presupuesto
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c2', null, 'aaaaaaaa-0000-0000-0000-00000000ca02', 6200000, 'CRC', null, '2026-11-08T15:00:00Z', 'confirmed');

select results_eq(
  $$ select budget_id::text, spent_minor, carry_minor from public.v_budget_progress order by budget_id $$,
  $$ values
       ('aaaaaaaa-0000-0000-0000-0000000000b0', 2000000::bigint, 0::bigint),       -- octubre: solo el del borde
       ('aaaaaaaa-0000-0000-0000-0000000000b1', 5200000::bigint, 8000000::bigint), -- 3M+1.5M+0.7M; arrastre 10M−2M
       ('aaaaaaaa-0000-0000-0000-0000000000b2', 6200000::bigint, 0::bigint),       -- rollover sin mes anterior
       ('aaaaaaaa-0000-0000-0000-0000000000b3', 4321::bigint, 0::bigint) $$,
  'gasto = suma de gastos confirmados del mes CR por categoría y moneda; arrastre de un mes'
);

-- La misma suma calculada directamente desde transactions
select is(
  (select spent_minor from public.v_budget_progress where budget_id = 'aaaaaaaa-0000-0000-0000-0000000000b1'),
  (select sum(amount_minor)::bigint from public.transactions
    where kind = 'expense' and status = 'confirmed' and currency = 'CRC'
      and category_id = 'aaaaaaaa-0000-0000-0000-00000000ca01'
      and (occurred_at at time zone 'America/Costa_Rica') >= '2026-11-01'
      and (occurred_at at time zone 'America/Costa_Rica') <  '2026-12-01'),
  'coincide con la suma directa de movimientos confirmados'
);

-- Arrastre: nunca negativo
update public.budgets set rollover = true where id = 'aaaaaaaa-0000-0000-0000-0000000000b0';
insert into public.budgets (category_id, month, amount_minor, rollover)
  values ('aaaaaaaa-0000-0000-0000-00000000ca02', '2026-12-01', 5000000, true);
select is(
  (select carry_minor from public.v_budget_progress
    where category_id = 'aaaaaaaa-0000-0000-0000-00000000ca02' and month = '2026-12-01'),
  0::bigint,
  'si el mes anterior se excedió, el arrastre es 0 (no negativo)'
);

select throws_ok($$
  insert into public.budgets (category_id, month, amount_minor) values ('aaaaaaaa-0000-0000-0000-00000000ca01', '2026-11-15', 1) $$,
  '23514', null, 'el mes del presupuesto debe ser el día 1');

-- Aislamiento
reset role;
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
select is((select count(*)::int from public.v_budget_progress), 0, 'B no ve el progreso de A');

reset role;
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
select is((select count(*)::int from public.v_budget_progress), 0, 'A sin MFA (aal1) no ve nada');

select * from finish();
rollback;
