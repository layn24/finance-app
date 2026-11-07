-- 0001_init.sql — Esquema inicial Finanzas PWA
-- Montos en unidad mínima (céntimos). RLS forzado en todas las tablas, exige MFA (aal2).
--
-- Aislamiento entre usuarios:
--   * RLS por operación con public.is_owner_aal2(user_id).
--   * Las FK NO pasan por RLS, así que toda referencia entre tablas es compuesta
--     (user_id, x_id) → (user_id, id): una fila solo puede apuntar a filas del mismo usuario.
--   * TRUNCATE ignora RLS: se revoca a anon y authenticated.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type currency_code   as enum ('CRC', 'USD');
create type account_kind    as enum ('cash', 'checking', 'savings', 'credit_card', 'digital_wallet');
create type category_kind   as enum ('expense', 'income');
create type tx_kind         as enum ('expense', 'income', 'transfer');
create type tx_source       as enum ('manual', 'email', 'import');
create type tx_status       as enum ('confirmed', 'pending_review', 'discarded');
create type loan_direction  as enum ('borrowed', 'lent');   -- debo / me deben
create type loan_status     as enum ('active', 'paid', 'cancelled');
create type ingest_result   as enum ('created', 'duplicate', 'unparsed', 'rejected', 'error');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_owner_aal2(row_user uuid)
returns boolean
language sql stable
set search_path = ''
as $$
  select row_user = (select auth.uid())
     and coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2';
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace function public.prevent_user_id_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'user_id is immutable';
  end if;
  return new;
end $$;

revoke execute on function public.set_updated_at(), public.prevent_user_id_change()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------
create table public.profiles (
  user_id          uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name     text check (char_length(display_name) <= 60),
  base_currency    currency_code not null default 'CRC',
  month_start_day  smallint not null default 1 check (month_start_day between 1 and 28),
  auto_lock_minutes smallint not null default 5 check (auto_lock_minutes between 1 and 60),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table public.accounts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),
  kind         account_kind not null,
  currency     currency_code not null default 'CRC',
  card_last4   char(4) check (card_last4 ~ '^[0-9]{4}$'),
  opening_balance_minor bigint not null default 0,
  color        text check (color ~ '^#[0-9A-Fa-f]{6}$'),
  archived     boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, id)
);

create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  parent_id   uuid,
  name        text not null check (char_length(name) between 1 and 40),
  kind        category_kind not null default 'expense',
  icon        text check (char_length(icon) <= 40),
  color       text check (color ~ '^#[0-9A-Fa-f]{6}$'),
  archived    boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, name, kind),
  unique (user_id, id),
  check (parent_id is distinct from id),
  foreign key (user_id, parent_id) references public.categories (user_id, id) on delete set null (parent_id)
);

create table public.transactions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind             tx_kind not null,
  account_id       uuid,
  to_account_id    uuid, -- solo transferencias
  category_id      uuid,
  amount_minor     bigint not null check (amount_minor > 0),
  currency         currency_code not null,
  occurred_at      timestamptz not null default now(),
  merchant         text check (char_length(merchant) <= 120),
  note             text check (char_length(note) <= 500),
  source           tx_source not null default 'manual',
  status           tx_status not null default 'confirmed',
  message_id_hash  text check (message_id_hash ~ '^[0-9a-f]{64}$'),
  loan_payment_id  uuid,
  savings_movement_id uuid,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint transfer_needs_target check (
    (kind = 'transfer' and account_id is not null and to_account_id is not null and to_account_id <> account_id)
    or (kind <> 'transfer' and to_account_id is null)
  ),
  unique (user_id, message_id_hash),
  unique (user_id, id),
  -- no action (no restrict): impide borrar una cuenta con movimientos, pero permite
  -- el borrado en cascada del usuario completo.
  foreign key (user_id, account_id)    references public.accounts (user_id, id),
  foreign key (user_id, to_account_id) references public.accounts (user_id, id),
  foreign key (user_id, category_id)   references public.categories (user_id, id) on delete set null (category_id)
);
create index transactions_user_date_idx on public.transactions (user_id, occurred_at desc);
create index transactions_user_status_idx on public.transactions (user_id, status);

create table public.budgets (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category_id   uuid not null,
  month         date not null check (extract(day from month) = 1), -- primer día del mes
  amount_minor  bigint not null check (amount_minor >= 0),
  currency      currency_code not null default 'CRC',
  rollover      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, category_id, month),
  foreign key (user_id, category_id) references public.categories (user_id, id) on delete cascade
);

create table public.savings_goals (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name               text not null check (char_length(name) between 1 and 60),
  target_minor       bigint not null check (target_minor > 0),
  currency           currency_code not null default 'CRC',
  target_date        date,
  account_id         uuid,
  icon               text check (char_length(icon) <= 40),
  color              text check (color ~ '^#[0-9A-Fa-f]{6}$'),
  archived           boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, account_id) references public.accounts (user_id, id) on delete set null (account_id)
);

create table public.savings_movements (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_id       uuid not null,
  amount_minor  bigint not null check (amount_minor <> 0), -- negativo = retiro
  occurred_at   timestamptz not null default now(),
  note          text check (char_length(note) <= 200),
  created_at    timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, goal_id) references public.savings_goals (user_id, id) on delete cascade
);

create table public.loans (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users(id) on delete cascade,
  direction          loan_direction not null,
  counterparty       text not null check (char_length(counterparty) between 1 and 80),
  principal_minor    bigint not null check (principal_minor > 0),
  currency           currency_code not null default 'CRC',
  annual_rate_bps    integer not null default 0 check (annual_rate_bps between 0 and 100000), -- 1250 = 12.50 %
  term_months        smallint check (term_months between 1 and 600),
  start_date         date not null,
  payment_day        smallint check (payment_day between 1 and 28),
  installment_minor  bigint check (installment_minor > 0),
  status             loan_status not null default 'active',
  note               text check (char_length(note) <= 500),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (user_id, id)
);

create table public.loan_payments (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  loan_id          uuid not null,
  paid_at          date not null default current_date,
  principal_minor  bigint not null default 0 check (principal_minor >= 0),
  interest_minor   bigint not null default 0 check (interest_minor >= 0),
  fees_minor       bigint not null default 0 check (fees_minor >= 0),
  note             text check (char_length(note) <= 200),
  created_at       timestamptz not null default now(),
  check (principal_minor + interest_minor + fees_minor > 0),
  unique (user_id, id),
  foreign key (user_id, loan_id) references public.loans (user_id, id) on delete cascade
);

alter table public.transactions
  add constraint transactions_loan_payment_fk
    foreign key (user_id, loan_payment_id) references public.loan_payments (user_id, id)
    on delete set null (loan_payment_id),
  add constraint transactions_savings_mov_fk
    foreign key (user_id, savings_movement_id) references public.savings_movements (user_id, id)
    on delete set null (savings_movement_id);

create table public.merchant_rules (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pattern       text not null check (char_length(pattern) between 2 and 80), -- coincidencia ILIKE '%pattern%'
  category_id   uuid,
  account_id    uuid,
  auto_confirm  boolean not null default false,
  priority      smallint not null default 100,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (user_id, category_id) references public.categories (user_id, id) on delete cascade,
  foreign key (user_id, account_id)  references public.accounts (user_id, id) on delete set null (account_id)
);

create table public.email_ingest_log (
  id               bigint generated always as identity primary key,
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  received_at      timestamptz not null default now(),
  message_id_hash  text not null check (message_id_hash ~ '^[0-9a-f]{64}$'),
  sender_domain    text check (char_length(sender_domain) <= 120),
  parser_id        text check (char_length(parser_id) <= 60),
  result           ingest_result not null,
  transaction_id   uuid,
  error            text check (char_length(error) <= 300),
  foreign key (user_id, transaction_id) references public.transactions (user_id, id)
    on delete set null (transaction_id)
);
create index email_ingest_log_user_idx on public.email_ingest_log (user_id, received_at desc);

create table public.exchange_rates (
  user_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day       date not null,
  usd_to_crc numeric(10,4) not null check (usd_to_crc > 0),
  primary key (user_id, day)
);

-- Rate limit para la Edge Function (solo service_role; sin user_id a propósito)
create table public.ingest_rate_limit (
  window_start timestamptz primary key,
  hits         integer not null default 0
);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','accounts','categories','transactions','budgets',
                           'savings_goals','loans','merchant_rules']
  loop
    execute format('create trigger %I_updated_at before update on public.%I
                    for each row execute function public.set_updated_at()', t, t);
  end loop;

  foreach t in array array['profiles','accounts','categories','transactions','budgets',
                           'savings_goals','savings_movements','loans','loan_payments',
                           'merchant_rules','email_ingest_log','exchange_rates']
  loop
    execute format('create trigger %I_user_immutable before update on public.%I
                    for each row execute function public.prevent_user_id_change()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- RLS y privilegios
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','accounts','categories','transactions','budgets',
                           'savings_goals','savings_movements','loans','loan_payments',
                           'merchant_rules','exchange_rates']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
    -- TRUNCATE no respeta RLS; REFERENCES/TRIGGER no hacen falta al cliente.
    execute format('revoke truncate, references, trigger on public.%I from authenticated', t);
    execute format('create policy %I_select on public.%I for select to authenticated using (public.is_owner_aal2(user_id))', t, t);
    execute format('create policy %I_insert on public.%I for insert to authenticated with check (public.is_owner_aal2(user_id))', t, t);
    execute format('create policy %I_update on public.%I for update to authenticated using (public.is_owner_aal2(user_id)) with check (public.is_owner_aal2(user_id))', t, t);
    execute format('create policy %I_delete on public.%I for delete to authenticated using (public.is_owner_aal2(user_id))', t, t);
  end loop;
end $$;

-- Log de ingesta: el usuario solo puede leer; escribe la Edge Function (service_role)
alter table public.email_ingest_log enable row level security;
alter table public.email_ingest_log force row level security;
revoke all on public.email_ingest_log from anon;
revoke insert, update, delete, truncate, references, trigger on public.email_ingest_log from authenticated;
create policy email_ingest_log_select on public.email_ingest_log
  for select to authenticated using (public.is_owner_aal2(user_id));

alter table public.ingest_rate_limit enable row level security;
alter table public.ingest_rate_limit force row level security;
revoke all on public.ingest_rate_limit from anon, authenticated;

revoke all on all sequences in schema public from anon;

-- Tablas y secuencias futuras: anon no recibe nada por defecto.
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;

-- ---------------------------------------------------------------------------
-- Vistas (security_invoker para respetar RLS)
-- ---------------------------------------------------------------------------
create view public.v_monthly_summary with (security_invoker = true) as
select
  user_id,
  date_trunc('month', occurred_at at time zone 'America/Costa_Rica')::date as month,
  currency,
  sum(amount_minor) filter (where kind = 'income')  as income_minor,
  sum(amount_minor) filter (where kind = 'expense') as expense_minor
from public.transactions
where status = 'confirmed'
group by 1, 2, 3;

create view public.v_budget_progress with (security_invoker = true) as
select
  b.id as budget_id, b.user_id, b.month, b.category_id, b.currency,
  b.amount_minor as budget_minor,
  coalesce(sum(t.amount_minor), 0) as spent_minor
from public.budgets b
left join public.transactions t
  on t.user_id = b.user_id
 and t.category_id = b.category_id
 and t.currency = b.currency
 and t.kind = 'expense'
 and t.status = 'confirmed'
 and date_trunc('month', t.occurred_at at time zone 'America/Costa_Rica')::date = b.month
group by b.id;

create view public.v_loan_balance with (security_invoker = true) as
select
  l.id as loan_id, l.user_id, l.direction, l.counterparty, l.currency, l.status,
  l.principal_minor,
  coalesce(sum(p.principal_minor), 0) as paid_principal_minor,
  coalesce(sum(p.interest_minor), 0)  as paid_interest_minor,
  l.principal_minor - coalesce(sum(p.principal_minor), 0) as outstanding_minor,
  max(p.paid_at) as last_payment_at
from public.loans l
left join public.loan_payments p on p.loan_id = l.id and p.user_id = l.user_id
group by l.id;

revoke all on public.v_monthly_summary, public.v_budget_progress, public.v_loan_balance from anon;
revoke all on public.v_monthly_summary, public.v_budget_progress, public.v_loan_balance from authenticated;
grant select on public.v_monthly_summary, public.v_budget_progress, public.v_loan_balance to authenticated;

-- ---------------------------------------------------------------------------
-- Perfil automático al crear usuario
-- (security definer justificado: corre en el contexto de GoTrue, sin auth.uid())
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
