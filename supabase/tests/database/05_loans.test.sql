-- Fase 7: préstamos, pagos, tope de capital, movimiento vinculado y aislamiento.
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
  ('aaaaaaaa-0000-0000-0000-0000000000d1', 'Dólares', 'checking', 'USD');

insert into public.loans (id, direction, counterparty, principal_minor, currency, annual_rate_bps, term_months, start_date) values
  ('aaaaaaaa-0000-0000-0000-0000000000f1', 'borrowed', 'Banco Nacional', 100000000, 'CRC', 1200, 12, '2026-10-15'),
  ('aaaaaaaa-0000-0000-0000-0000000000f2', 'lent', 'Primo', 5000000, 'CRC', 0, null, '2026-09-01');

-- Pago con movimiento vinculado (gasto, porque "debo")
select isnt(
  public.record_loan_payment('aaaaaaaa-0000-0000-0000-0000000000f1', '2026-11-15', 7884879, 1000000, 50000,
                             'Cuota 1', 'aaaaaaaa-0000-0000-0000-0000000000c1', null),
  null, 'record_loan_payment devuelve el id del pago');

select results_eq(
  $$ select kind::text, amount_minor, currency::text, merchant, (occurred_at at time zone 'America/Costa_Rica')::date
     from public.transactions where loan_payment_id is not null $$,
  $$ values ('expense', 8934879::bigint, 'CRC', 'Banco Nacional', '2026-11-15'::date) $$,
  'el movimiento vinculado es un gasto por capital + interés + cargos, en la fecha del pago (hora CR)'
);

-- Pago de un préstamo que me deben → ingreso; sin cuenta → sin movimiento
select lives_ok($$
  select public.record_loan_payment('aaaaaaaa-0000-0000-0000-0000000000f2', '2026-11-01', 1000000, 0, 0, null,
                                    'aaaaaaaa-0000-0000-0000-0000000000c1', null);
  select public.record_loan_payment('aaaaaaaa-0000-0000-0000-0000000000f2', '2026-11-05', 500000, 0, 0, null, null, null);
$$, 'pagos de un préstamo que me deben');
select is(
  (select count(*)::int from public.transactions where kind = 'income' and loan_payment_id is not null), 1,
  'me deben → el pago con cuenta crea un ingreso; sin cuenta no crea movimiento'
);

-- Moneda: la cuenta debe ser de la moneda del préstamo (trigger de movimientos) y todo se revierte
select throws_ok($$
  select public.record_loan_payment('aaaaaaaa-0000-0000-0000-0000000000f1', '2026-12-15', 100, 0, 0, null,
                                    'aaaaaaaa-0000-0000-0000-0000000000d1', null) $$,
  '23514', null, 'no se puede vincular un pago en ₡ a una cuenta en $');
select is((select count(*)::int from public.loan_payments where loan_id = 'aaaaaaaa-0000-0000-0000-0000000000f1'), 1,
  'el pago fallido no quedó registrado (atómico)');

-- Tope de capital
select throws_ok($$
  insert into public.loan_payments (loan_id, principal_minor) values ('aaaaaaaa-0000-0000-0000-0000000000f2', 3500001) $$,
  '23514', null, 'el capital pagado no puede superar el principal');
select lives_ok($$
  insert into public.loan_payments (loan_id, principal_minor) values ('aaaaaaaa-0000-0000-0000-0000000000f2', 3500000) $$,
  'pagar exactamente el saldo pendiente sí se puede');
select throws_ok($$
  update public.loans set principal_minor = 4000000 where id = 'aaaaaaaa-0000-0000-0000-0000000000f2' $$,
  '23514', null, 'no se puede bajar el principal por debajo de lo ya pagado');

select results_eq(
  $$ select loan_id::text, paid_principal_minor, paid_interest_minor, paid_fees_minor, outstanding_minor, payments_count
     from public.v_loan_balance order by loan_id $$,
  $$ values ('aaaaaaaa-0000-0000-0000-0000000000f1', 7884879::bigint, 1000000::bigint, 50000::bigint, 92115121::bigint, 1),
            ('aaaaaaaa-0000-0000-0000-0000000000f2', 5000000::bigint, 0::bigint, 0::bigint, 0::bigint, 3) $$,
  'saldo pendiente = principal − capital pagado'
);

-- Editar un pago actualiza también su movimiento vinculado (0007)
select lives_ok($$
  select public.update_loan_payment((select id from public.loan_payments where note = 'Cuota 1'),
                                    '2026-11-16', 7000000, 1000000, 0, 'Cuota 1') $$,
  'update_loan_payment');
select results_eq(
  $$ select p.principal_minor, t.amount_minor, (t.occurred_at at time zone 'America/Costa_Rica')::date
     from public.loan_payments p join public.transactions t on t.loan_payment_id = p.id
     where p.note = 'Cuota 1' $$,
  $$ values (7000000::bigint, 8000000::bigint, '2026-11-16'::date) $$,
  'el movimiento vinculado toma el nuevo total y la nueva fecha'
);
select throws_ok($$
  select public.update_loan_payment((select id from public.loan_payments where note = 'Cuota 1'),
                                    '2026-11-16', 100000001, 0, 0, null) $$,
  '23514', null, 'editar no permite superar el principal');
select throws_ok($$
  select public.update_loan_payment('00000000-0000-0000-0000-000000000000', '2026-11-16', 1, 0, 0, null) $$,
  'P0002', null, 'editar un pago inexistente falla');
select lives_ok($$
  select public.update_loan_payment((select id from public.loan_payments where note = 'Cuota 1'),
                                    '2026-11-15', 7884879, 1000000, 50000, 'Cuota 1') $$,
  'se restaura el pago original');

-- Borrar un pago borra su movimiento vinculado
select lives_ok($$
  select public.delete_loan_payment((select id from public.loan_payments where note = 'Cuota 1')) $$,
  'delete_loan_payment');
select is((select count(*)::int from public.transactions where kind = 'expense'), 0,
  'el movimiento vinculado se borró con el pago');

-- Fecha esperada de devolución (0006)
select lives_ok($$
  update public.loans set due_date = '2026-12-31' where id = 'aaaaaaaa-0000-0000-0000-0000000000f2' $$,
  'se puede registrar para cuándo te devuelven el dinero');
select is((select due_date from public.v_loan_balance where loan_id = 'aaaaaaaa-0000-0000-0000-0000000000f2'),
  '2026-12-31'::date, 'v_loan_balance expone due_date');
select throws_ok($$
  update public.loans set due_date = '2026-08-31' where id = 'aaaaaaaa-0000-0000-0000-0000000000f2' $$,
  '23514', null, 'la fecha de devolución no puede ser anterior a la del préstamo');

-- Aislamiento
reset role;
select set_config('request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
select is((select count(*)::int from public.v_loan_balance), 0, 'B no ve préstamos de A');
select throws_ok($$
  select public.record_loan_payment('aaaaaaaa-0000-0000-0000-0000000000f1', '2026-12-15', 1, 0, 0, null, null, null) $$,
  'P0002', null, 'B no puede registrar pagos en préstamos de A');
select throws_ok($$
  select public.update_loan_payment((select id from public.loan_payments limit 1), '2026-11-16', 1, 0, 0, null) $$,
  'P0002', null, 'B no puede editar pagos de A');
select lives_ok($$ select public.delete_loan_payment((select id from public.loan_payments limit 1)) $$,
  'delete_loan_payment de B no falla…');

reset role;
select is((select count(*)::int from public.loan_payments
           where user_id = '11111111-1111-1111-1111-111111111111'), 3, '…pero no borra pagos de A');

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
select is((select count(*)::int from public.v_loan_balance), 0, 'A sin MFA (aal1) no ve nada');
select throws_ok($$
  select public.record_loan_payment('aaaaaaaa-0000-0000-0000-0000000000f1', '2026-12-15', 1, 0, 0, null, null, null) $$,
  'P0002', null, 'sin MFA no se pueden registrar pagos');

select * from finish();
rollback;
