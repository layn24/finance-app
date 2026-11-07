-- 0006 — Fecha esperada de devolución / fecha límite de un préstamo.
-- Útil sobre todo para dinero prestado a otras personas, sin tasa ni plazo en cuotas.

alter table public.loans
  add column due_date date,
  add constraint loans_due_after_start check (due_date is null or due_date >= start_date);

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
  l.due_date,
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
