-- 0005 — Fase 7: préstamos.
--   * El capital pagado nunca supera el principal (ni al bajar el principal de un préstamo).
--   * v_loan_balance rehecha: montos bigint, cargos, cantidad de pagos.
--   * record_loan_payment(): registra el pago y, opcionalmente, el movimiento vinculado
--     (gasto si debo, ingreso si me deben) en UNA transacción. SECURITY INVOKER → RLS + aal2.
--   * delete_loan_payment(): borra el pago y su movimiento vinculado.

-- ---------------------------------------------------------------------------
-- Capital pagado ≤ principal
-- ---------------------------------------------------------------------------
create or replace function public.check_loan_principal()
returns trigger language plpgsql set search_path = '' as $$
declare
  total bigint;
  paid  bigint;
begin
  select l.principal_minor into total from public.loans l where l.id = new.loan_id for update;
  if not found then
    return new; -- préstamo no visible: la FK compuesta rechaza la fila (23503)
  end if;
  select coalesce(sum(p.principal_minor), 0) into paid
  from public.loan_payments p
  where p.loan_id = new.loan_id and (tg_op = 'INSERT' or p.id <> new.id);
  if paid + new.principal_minor > total then
    raise exception 'principal paid exceeds the loan principal' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.check_loan_principal() from public, anon, authenticated;

create trigger loan_payments_principal_check
  before insert or update of principal_minor, loan_id on public.loan_payments
  for each row execute function public.check_loan_principal();

create or replace function public.check_loan_principal_not_below_paid()
returns trigger language plpgsql set search_path = '' as $$
declare
  paid bigint;
begin
  select coalesce(sum(p.principal_minor), 0) into paid
  from public.loan_payments p where p.loan_id = new.id;
  if new.principal_minor < paid then
    raise exception 'principal cannot be lower than the principal already paid'
      using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.check_loan_principal_not_below_paid() from public, anon, authenticated;

create trigger loans_principal_not_below_paid
  before update of principal_minor on public.loans
  for each row execute function public.check_loan_principal_not_below_paid();

create index loan_payments_loan_idx on public.loan_payments (user_id, loan_id, paid_at desc);
create index transactions_loan_payment_idx on public.transactions (user_id, loan_payment_id)
  where loan_payment_id is not null;

-- ---------------------------------------------------------------------------
-- Saldo por préstamo
-- ---------------------------------------------------------------------------
drop view public.v_loan_balance;

create view public.v_loan_balance with (security_invoker = true) as
select
  l.id as loan_id,
  l.user_id,
  l.direction,
  l.counterparty,
  l.currency,
  l.status,
  l.principal_minor,
  l.annual_rate_bps,
  l.term_months,
  l.start_date,
  l.payment_day,
  l.installment_minor,
  l.note,
  l.created_at,
  coalesce(sum(p.principal_minor), 0)::bigint as paid_principal_minor,
  coalesce(sum(p.interest_minor), 0)::bigint  as paid_interest_minor,
  coalesce(sum(p.fees_minor), 0)::bigint      as paid_fees_minor,
  (l.principal_minor - coalesce(sum(p.principal_minor), 0))::bigint as outstanding_minor,
  count(p.id)::integer as payments_count,
  max(p.paid_at) as last_payment_at
from public.loans l
left join public.loan_payments p on p.loan_id = l.id and p.user_id = l.user_id
group by l.id;

revoke all on public.v_loan_balance from anon, authenticated;
grant select on public.v_loan_balance to authenticated;

-- ---------------------------------------------------------------------------
-- Registrar / borrar pagos (atómico)
-- ---------------------------------------------------------------------------
create or replace function public.record_loan_payment(
  p_loan_id uuid,
  p_paid_at date,
  p_principal_minor bigint,
  p_interest_minor bigint,
  p_fees_minor bigint default 0,
  p_note text default null,
  p_account_id uuid default null,
  p_category_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_loan public.loans;
  v_payment_id uuid;
begin
  select * into v_loan from public.loans where id = p_loan_id;
  if not found then
    raise exception 'loan not found' using errcode = 'P0002';
  end if;

  insert into public.loan_payments (loan_id, paid_at, principal_minor, interest_minor, fees_minor, note)
  values (p_loan_id, p_paid_at, p_principal_minor, p_interest_minor, coalesce(p_fees_minor, 0), p_note)
  returning id into v_payment_id;

  if p_account_id is not null then
    insert into public.transactions
      (kind, account_id, category_id, amount_minor, currency, occurred_at, merchant, note, loan_payment_id)
    values (
      (case when v_loan.direction = 'borrowed' then 'expense' else 'income' end)::public.tx_kind,
      p_account_id,
      p_category_id,
      p_principal_minor + p_interest_minor + coalesce(p_fees_minor, 0),
      v_loan.currency,
      (p_paid_at + time '12:00') at time zone 'America/Costa_Rica',
      v_loan.counterparty,
      p_note,
      v_payment_id
    );
  end if;

  return v_payment_id;
end $$;

revoke execute on function public.record_loan_payment(uuid, date, bigint, bigint, bigint, text, uuid, uuid)
  from public, anon;
grant execute on function public.record_loan_payment(uuid, date, bigint, bigint, bigint, text, uuid, uuid)
  to authenticated;

create or replace function public.delete_loan_payment(p_payment_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.transactions where loan_payment_id = p_payment_id;
  delete from public.loan_payments where id = p_payment_id;
end $$;

revoke execute on function public.delete_loan_payment(uuid) from public, anon;
grant execute on function public.delete_loan_payment(uuid) to authenticated;
