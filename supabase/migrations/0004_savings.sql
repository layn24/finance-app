-- 0004 — Fase 6: ahorros.
--   * Los aportes (+) y retiros (−) registran el avance de la meta; no mueven dinero entre cuentas.
--   * Lo ahorrado nunca puede quedar negativo (no se retira más de lo aportado).
--   * La moneda de la meta coincide con la de su cuenta asociada (si tiene).
--   * v_savings_progress: meta + total ahorrado (security_invoker → respeta RLS).

-- ---------------------------------------------------------------------------
-- Saldo de la meta nunca negativo
-- ---------------------------------------------------------------------------
create or replace function public.check_savings_balance()
returns trigger language plpgsql set search_path = '' as $$
declare
  saved bigint;
begin
  -- Serializa movimientos concurrentes de la misma meta.
  perform 1 from public.savings_goals g where g.id = new.goal_id for update;

  select coalesce(sum(m.amount_minor), 0) into saved
  from public.savings_movements m
  where m.goal_id = new.goal_id
    and (tg_op = 'INSERT' or m.id <> new.id);

  if saved + new.amount_minor < 0 then
    raise exception 'withdrawal exceeds saved amount' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.check_savings_balance() from public, anon, authenticated;

create trigger savings_movements_balance_check
  before insert or update of amount_minor, goal_id on public.savings_movements
  for each row execute function public.check_savings_balance();

-- Borrar un aporte tampoco puede dejar la meta en negativo.
create or replace function public.check_savings_balance_on_delete()
returns trigger language plpgsql set search_path = '' as $$
declare
  saved bigint;
begin
  select coalesce(sum(m.amount_minor), 0) into saved
  from public.savings_movements m
  where m.goal_id = old.goal_id and m.id <> old.id;

  -- Si la meta ya no existe (borrado en cascada), no hay nada que validar.
  if saved < 0 and exists (select 1 from public.savings_goals g where g.id = old.goal_id) then
    raise exception 'deleting this contribution would leave a negative balance'
      using errcode = '23514';
  end if;
  return old;
end $$;
revoke execute on function public.check_savings_balance_on_delete() from public, anon, authenticated;

create trigger savings_movements_balance_check_delete
  before delete on public.savings_movements
  for each row execute function public.check_savings_balance_on_delete();

create index savings_movements_goal_idx on public.savings_movements (user_id, goal_id, occurred_at desc);

-- ---------------------------------------------------------------------------
-- Moneda de la meta = moneda de su cuenta (solo si la cuenta es visible por RLS;
-- si no, la FK compuesta rechaza la fila con 23503)
-- ---------------------------------------------------------------------------
create or replace function public.check_savings_goal_currency()
returns trigger language plpgsql set search_path = '' as $$
declare
  acc_cur public.currency_code;
begin
  if new.account_id is not null then
    select a.currency into acc_cur from public.accounts a where a.id = new.account_id;
    if found and acc_cur <> new.currency then
      raise exception 'goal currency % does not match account currency %', new.currency, acc_cur
        using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.check_savings_goal_currency() from public, anon, authenticated;

create trigger savings_goals_currency_check
  before insert or update of account_id, currency on public.savings_goals
  for each row execute function public.check_savings_goal_currency();

-- ---------------------------------------------------------------------------
-- Progreso por meta
-- ---------------------------------------------------------------------------
create view public.v_savings_progress with (security_invoker = true) as
select
  g.id as goal_id,
  g.user_id,
  g.name,
  g.currency,
  g.target_minor,
  g.target_date,
  g.account_id,
  g.icon,
  g.color,
  g.archived,
  g.created_at,
  coalesce(sum(m.amount_minor), 0)::bigint as saved_minor,
  max(m.occurred_at) as last_movement_at
from public.savings_goals g
left join public.savings_movements m on m.goal_id = g.id and m.user_id = g.user_id
group by g.id;

revoke all on public.v_savings_progress from anon, authenticated;
grant select on public.v_savings_progress to authenticated;
