-- 0003 — Fase 5: presupuestos.
--   * v_budget_progress con montos bigint y arrastre (rollover) de UN mes:
--     si el presupuesto tiene rollover y existe el del mes anterior (misma categoría y moneda),
--     carry = max(presupuesto anterior − gasto anterior, 0). Sin arrastre encadenado ni negativo.
--   * Gasto = movimientos confirmados de tipo gasto, misma categoría y moneda, del mes en hora de
--     Costa Rica. Pendientes, transferencias e ingresos no cuentan.

-- Un presupuesto por categoría, mes y MONEDA (p. ej. "Suscripciones" en ₡ y en $).
alter table public.budgets
  drop constraint budgets_user_id_category_id_month_key,
  add constraint budgets_user_category_month_currency_key
    unique (user_id, category_id, month, currency);

drop view public.v_budget_progress;

create view public.v_budget_progress with (security_invoker = true) as
with spent as (
  select
    t.user_id,
    t.category_id,
    t.currency,
    date_trunc('month', t.occurred_at at time zone 'America/Costa_Rica')::date as month,
    sum(t.amount_minor)::bigint as spent_minor
  from public.transactions t
  where t.kind = 'expense' and t.status = 'confirmed' and t.category_id is not null
  group by 1, 2, 3, 4
)
select
  b.id            as budget_id,
  b.user_id,
  b.month,
  b.category_id,
  b.currency,
  b.amount_minor  as budget_minor,
  b.rollover,
  coalesce(s.spent_minor, 0)::bigint as spent_minor,
  (case
     when b.rollover and p.id is not null
       then greatest(p.amount_minor - coalesce(ps.spent_minor, 0), 0)
     else 0
   end)::bigint as carry_minor
from public.budgets b
left join spent s
  on s.user_id = b.user_id and s.category_id = b.category_id
 and s.currency = b.currency and s.month = b.month
left join public.budgets p
  on p.user_id = b.user_id and p.category_id = b.category_id
 and p.currency = b.currency and p.month = (b.month - interval '1 month')::date
left join spent ps
  on ps.user_id = p.user_id and ps.category_id = p.category_id
 and ps.currency = p.currency and ps.month = p.month;

revoke all on public.v_budget_progress from anon, authenticated;
grant select on public.v_budget_progress to authenticated;

create index budgets_user_month_idx on public.budgets (user_id, month);
