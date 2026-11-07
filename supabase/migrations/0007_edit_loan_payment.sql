-- 0007 — Editar un pago de préstamo (y su movimiento vinculado) en una sola transacción.
-- SECURITY INVOKER: pasa por RLS + aal2; el trigger de capital (0005) sigue validando el tope.

create or replace function public.update_loan_payment(
  p_payment_id uuid,
  p_paid_at date,
  p_principal_minor bigint,
  p_interest_minor bigint,
  p_fees_minor bigint default 0,
  p_note text default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.loan_payments
     set paid_at = p_paid_at,
         principal_minor = p_principal_minor,
         interest_minor = p_interest_minor,
         fees_minor = coalesce(p_fees_minor, 0),
         note = p_note
   where id = p_payment_id;
  if not found then
    raise exception 'payment not found' using errcode = 'P0002';
  end if;

  update public.transactions
     set amount_minor = p_principal_minor + p_interest_minor + coalesce(p_fees_minor, 0),
         occurred_at = (p_paid_at + time '12:00') at time zone 'America/Costa_Rica',
         note = p_note
   where loan_payment_id = p_payment_id;
end $$;

revoke execute on function public.update_loan_payment(uuid, date, bigint, bigint, bigint, text)
  from public, anon;
grant execute on function public.update_loan_payment(uuid, date, bigint, bigint, bigint, text)
  to authenticated;
