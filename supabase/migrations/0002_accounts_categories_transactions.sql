-- 0002 — Fase 4: cuentas, categorías y movimientos.
--   * Transferencias entre monedas: to_amount_minor = monto acreditado en la cuenta destino.
--   * La moneda del movimiento debe coincidir con la de su cuenta (saldos coherentes).
--   * v_account_balances: saldo por cuenta (security_invoker → respeta RLS).
--   * seed_default_categories(): categorías sugeridas; SECURITY INVOKER (pasa por RLS + aal2).

-- ---------------------------------------------------------------------------
-- Transferencias con monto destino
-- ---------------------------------------------------------------------------
alter table public.transactions
  add column to_amount_minor bigint check (to_amount_minor > 0),
  add constraint to_amount_only_transfer check (kind = 'transfer' or to_amount_minor is null);

-- ---------------------------------------------------------------------------
-- Coherencia de monedas (solo con cuentas visibles para quien escribe: si la cuenta no es
-- visible por RLS no se valida aquí y la FK compuesta rechaza la fila con 23503, sin revelar
-- si el id existe).
-- ---------------------------------------------------------------------------
create or replace function public.check_transaction_currency()
returns trigger language plpgsql set search_path = '' as $$
declare
  from_cur public.currency_code;
  to_cur   public.currency_code;
begin
  if new.account_id is not null then
    select a.currency into from_cur from public.accounts a where a.id = new.account_id;
    if found and from_cur <> new.currency then
      raise exception 'currency % does not match account currency %', new.currency, from_cur
        using errcode = '23514';
    end if;
  end if;

  if new.kind = 'transfer' and new.to_account_id is not null then
    select a.currency into to_cur from public.accounts a where a.id = new.to_account_id;
    if found then
      if to_cur = new.currency then
        new.to_amount_minor := null; -- misma moneda: se acredita el mismo monto
      elsif new.to_amount_minor is null then
        raise exception 'to_amount_minor is required for transfers between currencies'
          using errcode = '23514';
      end if;
    end if;
  end if;

  return new;
end $$;
revoke execute on function public.check_transaction_currency() from public, anon, authenticated;

create trigger transactions_currency_check
  before insert or update of kind, account_id, to_account_id, currency, to_amount_minor
  on public.transactions
  for each row execute function public.check_transaction_currency();

-- Cambiar la moneda de una cuenta con movimientos dejaría saldos incoherentes.
create or replace function public.prevent_account_currency_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.currency is distinct from old.currency and exists (
    select 1 from public.transactions t
    where t.account_id = old.id or t.to_account_id = old.id
  ) then
    raise exception 'cannot change the currency of an account with transactions'
      using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.prevent_account_currency_change() from public, anon, authenticated;

create trigger accounts_currency_immutable
  before update of currency on public.accounts
  for each row execute function public.prevent_account_currency_change();

create index transactions_user_account_idx on public.transactions (user_id, account_id);
create index transactions_user_to_account_idx on public.transactions (user_id, to_account_id)
  where to_account_id is not null;

-- ---------------------------------------------------------------------------
-- Saldos por cuenta (solo movimientos confirmados)
-- ---------------------------------------------------------------------------
create view public.v_account_balances with (security_invoker = true) as
select
  a.id as account_id,
  a.user_id,
  a.currency,
  a.opening_balance_minor,
  (a.opening_balance_minor + coalesce(sum(
    case
      when t.to_account_id = a.id then coalesce(t.to_amount_minor, t.amount_minor)
      when t.kind = 'income' then t.amount_minor
      else -t.amount_minor -- gasto o transferencia saliente
    end
  ), 0))::bigint as balance_minor
from public.accounts a
left join public.transactions t
  on t.user_id = a.user_id
 and (t.account_id = a.id or t.to_account_id = a.id)
 and t.status = 'confirmed'
group by a.id;

revoke all on public.v_account_balances from anon, authenticated;
grant select on public.v_account_balances to authenticated;

-- ---------------------------------------------------------------------------
-- Categorías sugeridas (idempotente). Iconos = nombres del mapa de iconos del frontend.
-- ---------------------------------------------------------------------------
create or replace function public.seed_default_categories()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  inserted integer;
begin
  insert into public.categories (name, kind, icon, color)
  values
    ('Supermercado',        'expense', 'shopping-cart',  '#16A34A'),
    ('Restaurantes',        'expense', 'utensils',       '#EA580C'),
    ('Transporte',          'expense', 'bus',            '#2563EB'),
    ('Combustible',         'expense', 'fuel',           '#0891B2'),
    ('Vivienda',            'expense', 'house',          '#7C3AED'),
    ('Servicios',           'expense', 'lightbulb',      '#CA8A04'),
    ('Internet y teléfono', 'expense', 'wifi',           '#0D9488'),
    ('Salud',               'expense', 'heart-pulse',    '#DC2626'),
    ('Educación',           'expense', 'graduation-cap', '#4F46E5'),
    ('Entretenimiento',     'expense', 'clapperboard',   '#DB2777'),
    ('Compras',             'expense', 'shopping-bag',   '#9333EA'),
    ('Suscripciones',       'expense', 'repeat',         '#0284C7'),
    ('Mascotas',            'expense', 'paw-print',      '#B45309'),
    ('Regalos',             'expense', 'gift',           '#E11D48'),
    ('Otros gastos',        'expense', 'ellipsis',       '#64748B'),
    ('Salario',             'income',  'briefcase',      '#15803D'),
    ('Ventas',              'income',  'store',          '#0F766E'),
    ('Intereses',           'income',  'percent',        '#0369A1'),
    ('Reembolsos',          'income',  'rotate-ccw',     '#7C3AED'),
    ('Otros ingresos',      'income',  'ellipsis',       '#64748B')
  on conflict (user_id, name, kind) do nothing;
  get diagnostics inserted = row_count;
  return inserted;
end $$;

revoke execute on function public.seed_default_categories() from public, anon;
grant execute on function public.seed_default_categories() to authenticated;
