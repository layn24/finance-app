-- 0008 — Fase 8: vistas para el Resumen.
-- Todas cuentan solo movimientos CONFIRMADOS (las transferencias no son gasto ni ingreso), agrupan por día/mes en hora de Costa Rica y
-- devuelven bigint (unidades mínimas exactas). security_invoker → respetan RLS + aal2.

-- Totales mensuales (antes devolvía numeric)
drop view public.v_monthly_summary;

create view public.v_monthly_summary with (security_invoker = true) as
select
  user_id,
  date_trunc('month', occurred_at at time zone 'America/Costa_Rica')::date as month,
  currency,
  coalesce(sum(amount_minor) filter (where kind = 'income'), 0)::bigint  as income_minor,
  coalesce(sum(amount_minor) filter (where kind = 'expense'), 0)::bigint as expense_minor
from public.transactions
where status = 'confirmed' and kind <> 'transfer'
group by 1, 2, 3;

-- Totales por día (para "gasto vs. el mismo día del mes anterior")
create view public.v_daily_summary with (security_invoker = true) as
select
  user_id,
  (occurred_at at time zone 'America/Costa_Rica')::date as day,
  currency,
  coalesce(sum(amount_minor) filter (where kind = 'income'), 0)::bigint  as income_minor,
  coalesce(sum(amount_minor) filter (where kind = 'expense'), 0)::bigint as expense_minor
from public.transactions
where status = 'confirmed' and kind <> 'transfer'
group by 1, 2, 3;

-- Gasto por categoría y mes (category_id null = sin categoría)
create view public.v_category_spend with (security_invoker = true) as
select
  user_id,
  date_trunc('month', occurred_at at time zone 'America/Costa_Rica')::date as month,
  currency,
  category_id,
  sum(amount_minor)::bigint as spent_minor,
  count(*)::integer as tx_count
from public.transactions
where status = 'confirmed' and kind = 'expense'
group by 1, 2, 3, 4;

revoke all on public.v_monthly_summary, public.v_daily_summary, public.v_category_spend
  from anon, authenticated;
grant select on public.v_monthly_summary, public.v_daily_summary, public.v_category_spend
  to authenticated;
