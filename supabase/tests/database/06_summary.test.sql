-- Fase 8 (aceptación): los totales del Resumen = suma de movimientos confirmados.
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

insert into public.transactions (kind, account_id, to_account_id, category_id, amount_minor, currency, occurred_at, status) values
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', null, 'aaaaaaaa-0000-0000-0000-00000000ca01', 3000000, 'CRC', '2026-11-05T15:00:00Z', 'confirmed'),
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c2', null, 'aaaaaaaa-0000-0000-0000-00000000ca01', 1500000, 'CRC', '2026-11-05T20:00:00Z', 'confirmed'),
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', null, 'aaaaaaaa-0000-0000-0000-00000000ca02', 1250000, 'CRC', '2026-11-12T15:00:00Z', 'confirmed'),
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', null, null, 400000, 'CRC', '2026-11-12T16:00:00Z', 'confirmed'),
  -- 2026-12-01 05:00 UTC = 30 nov 23:00 CR → noviembre, día 30
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', null, 'aaaaaaaa-0000-0000-0000-00000000ca02', 700000, 'CRC', '2026-12-01T05:00:00Z', 'confirmed'),
  ('income', 'aaaaaaaa-0000-0000-0000-0000000000c1', null, 'aaaaaaaa-0000-0000-0000-00000000ca03', 80000000, 'CRC', '2026-11-15T15:00:00Z', 'confirmed'),
  -- No cuentan como gasto/ingreso: pendiente, descartado, transferencia
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', null, 'aaaaaaaa-0000-0000-0000-00000000ca01', 999999, 'CRC', '2026-11-05T15:00:00Z', 'pending_review'),
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', null, 'aaaaaaaa-0000-0000-0000-00000000ca01', 888888, 'CRC', '2026-11-05T15:00:00Z', 'discarded'),
  ('transfer', 'aaaaaaaa-0000-0000-0000-0000000000c1', 'aaaaaaaa-0000-0000-0000-0000000000c2', null, 600000, 'CRC', '2026-11-06T15:00:00Z', 'confirmed'),
  -- Otra moneda y otro mes
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000d1', null, 'aaaaaaaa-0000-0000-0000-00000000ca01', 4321, 'USD', '2026-11-08T15:00:00Z', 'confirmed'),
  ('expense', 'aaaaaaaa-0000-0000-0000-0000000000c1', null, 'aaaaaaaa-0000-0000-0000-00000000ca01', 2000000, 'CRC', '2026-10-05T15:00:00Z', 'confirmed');

-- Referencia: suma directa de movimientos confirmados de noviembre (hora CR) en ₡
create temp table expected as
select
  coalesce(sum(amount_minor) filter (where kind = 'expense'), 0)::bigint as expense,
  coalesce(sum(amount_minor) filter (where kind = 'income'), 0)::bigint  as income
from public.transactions
where status = 'confirmed' and currency = 'CRC'
  and (occurred_at at time zone 'America/Costa_Rica') >= '2026-11-01'
  and (occurred_at at time zone 'America/Costa_Rica') <  '2026-12-01';

select is((select expense from expected), 6850000::bigint, 'referencia: gasto de noviembre = 68 500');

select results_eq(
  $$ select income_minor, expense_minor from public.v_monthly_summary
     where month = '2026-11-01' and currency = 'CRC' $$,
  $$ select income, expense from expected $$,
  'v_monthly_summary = suma de confirmados del mes'
);

select is(
  (select sum(expense_minor)::bigint from public.v_daily_summary
    where currency = 'CRC' and day between '2026-11-01' and '2026-11-30'),
  (select expense from expected),
  'la suma de v_daily_summary del mes = total del mes'
);

select results_eq(
  $$ select day, expense_minor from public.v_daily_summary where currency = 'CRC' order by day $$,
  $$ values ('2026-10-05'::date, 2000000::bigint), ('2026-11-05', 4500000), ('2026-11-12', 1650000),
            ('2026-11-15', 0), ('2026-11-30', 700000) $$,
  'gasto por día en hora CR; el día con solo ingreso tiene gasto 0'
);

select is(
  (select sum(spent_minor)::bigint from public.v_category_spend
    where month = '2026-11-01' and currency = 'CRC'),
  (select expense from expected),
  'la suma de v_category_spend del mes = total del mes'
);

select results_eq(
  $$ select category_id::text, spent_minor, tx_count from public.v_category_spend
     where month = '2026-11-01' and currency = 'CRC' order by spent_minor desc $$,
  $$ values ('aaaaaaaa-0000-0000-0000-00000000ca01', 4500000::bigint, 2),
            ('aaaaaaaa-0000-0000-0000-00000000ca02', 1950000::bigint, 2),
            (null, 400000::bigint, 1) $$,
  'gasto por categoría (sin categoría incluido), sin pendientes ni transferencias'
);

-- Aislamiento
reset role;
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
select is((select count(*)::int from public.v_daily_summary), 0, 'B no ve totales diarios de A');
select is((select count(*)::int from public.v_category_spend), 0, 'B no ve gasto por categoría de A');
select is((select count(*)::int from public.v_monthly_summary), 0, 'B no ve totales mensuales de A');

select * from finish();
rollback;
