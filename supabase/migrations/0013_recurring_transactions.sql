-- 0013 — Movimientos recurrentes (alquiler, salario, suscripciones…).
--   * recurring_transactions: plantilla con frecuencia semanal, mensual o anual.
--     La próxima fecha se calcula desde la fecha de inicio (start_date + n periodos), así un
--     31 de enero sigue en 28/29 de febrero y vuelve a 31 de marzo (sin arrastrar el día).
--   * generate_recurring_transactions(): crea los movimientos que ya tocan (hasta hoy en
--     Costa Rica), confirmados o "Por revisar" según la plantilla. SECURITY INVOKER: desde la
--     app pasa por RLS + aal2 (solo las del usuario); desde pg_cron (postgres, BYPASSRLS)
--     procesa a todos. Idempotente: bloquea cada plantilla y avanza su contador en la misma
--     transacción, así dos ejecuciones a la vez no duplican.

alter type public.tx_source add value if not exists 'recurring';

create type public.recurrence_freq as enum ('weekly', 'monthly', 'yearly');

create table public.recurring_transactions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind          public.tx_kind not null check (kind in ('expense', 'income')),
  account_id    uuid not null,
  category_id   uuid,
  amount_minor  bigint not null check (amount_minor > 0),
  currency      public.currency_code not null,
  merchant      text check (char_length(merchant) <= 120),
  note          text check (char_length(note) <= 500),
  frequency     public.recurrence_freq not null default 'monthly',
  start_date    date not null,
  end_date      date,
  -- Movimientos ya generados; la próxima fecha es start_date + occurrences periodos.
  occurrences   integer not null default 0 check (occurrences >= 0),
  next_date     date generated always as ((
    start_date + case frequency
      when 'weekly'  then occurrences * interval '7 days'
      when 'monthly' then occurrences * interval '1 month'
      else                occurrences * interval '1 year'
    end
  )::date) stored,
  -- true: se registra confirmado; false: queda en "Por revisar" (montos que varían).
  auto_confirm  boolean not null default false,
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (end_date is null or end_date >= start_date),
  unique (user_id, id),
  foreign key (user_id, account_id) references public.accounts (user_id, id) on delete cascade,
  foreign key (user_id, category_id) references public.categories (user_id, id)
    on delete set null (category_id)
);
create index recurring_due_idx on public.recurring_transactions (next_date) where active;

alter table public.transactions
  add column recurring_id uuid,
  add constraint transactions_recurring_fk foreign key (user_id, recurring_id)
    references public.recurring_transactions (user_id, id) on delete set null (recurring_id);
create index transactions_recurring_idx on public.transactions (recurring_id)
  where recurring_id is not null;

create trigger recurring_transactions_updated_at before update on public.recurring_transactions
  for each row execute function public.set_updated_at();
create trigger recurring_transactions_user_immutable before update on public.recurring_transactions
  for each row execute function public.prevent_user_id_change();

-- Misma regla que transactions: la moneda debe ser la de la cuenta.
create or replace function public.check_recurring_currency()
returns trigger language plpgsql set search_path = '' as $$
declare
  acc_cur public.currency_code;
begin
  select a.currency into acc_cur from public.accounts a where a.id = new.account_id;
  if found and acc_cur <> new.currency then
    raise exception 'currency % does not match account currency %', new.currency, acc_cur
      using errcode = '23514';
  end if;
  -- Cambiar la fecha de inicio o la frecuencia reinicia el calendario desde esa fecha.
  if tg_op = 'UPDATE' and (new.start_date is distinct from old.start_date
                           or new.frequency is distinct from old.frequency) then
    new.occurrences := 0;
  end if;
  return new;
end $$;
revoke execute on function public.check_recurring_currency() from public, anon, authenticated;

create trigger recurring_transactions_check
  before insert or update on public.recurring_transactions
  for each row execute function public.check_recurring_currency();

-- RLS: igual que el resto de tablas del usuario (0001).
alter table public.recurring_transactions enable row level security;
alter table public.recurring_transactions force row level security;
revoke all on public.recurring_transactions from anon;
revoke truncate, references, trigger on public.recurring_transactions from authenticated;
create policy recurring_transactions_select on public.recurring_transactions
  for select to authenticated using (public.is_owner_aal2(user_id));
create policy recurring_transactions_insert on public.recurring_transactions
  for insert to authenticated with check (public.is_owner_aal2(user_id));
create policy recurring_transactions_update on public.recurring_transactions
  for update to authenticated using (public.is_owner_aal2(user_id))
  with check (public.is_owner_aal2(user_id));
create policy recurring_transactions_delete on public.recurring_transactions
  for delete to authenticated using (public.is_owner_aal2(user_id));

-- ---------------------------------------------------------------------------
-- Generación. Máximo 60 movimientos por plantilla y ejecución (un año semanal sin abrir la
-- app); el resto sale en la siguiente.
-- ---------------------------------------------------------------------------
create or replace function public.generate_recurring_transactions()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  today   date := (now() at time zone 'America/Costa_Rica')::date;
  r       public.recurring_transactions;
  due     date;
  made    integer;
  created integer := 0;
begin
  for r in
    select * from public.recurring_transactions t
    where t.active and t.next_date <= today
      and (t.end_date is null or t.next_date <= t.end_date)
    order by t.next_date
    for update skip locked
  loop
    due := r.next_date;
    made := 0;
    while due <= today and (r.end_date is null or due <= r.end_date) and made < 60 loop
      insert into public.transactions (
        user_id, kind, account_id, category_id, amount_minor, currency, occurred_at,
        merchant, note, source, status, recurring_id
      ) values (
        r.user_id, r.kind, r.account_id, r.category_id, r.amount_minor, r.currency,
        (due + time '12:00') at time zone 'America/Costa_Rica',
        r.merchant, r.note, 'recurring',
        case when r.auto_confirm then 'confirmed' else 'pending_review' end::public.tx_status,
        r.id
      );
      made := made + 1;
      update public.recurring_transactions t
        set occurrences = t.occurrences + 1
        where t.id = r.id
        returning t.next_date into due;
    end loop;
    -- Terminó su fecha final: queda inactiva (se ve como "Terminado").
    if r.end_date is not null and due > r.end_date then
      update public.recurring_transactions t set active = false where t.id = r.id;
    end if;
    created := created + made;
  end loop;
  return created;
end $$;

revoke execute on function public.generate_recurring_transactions() from public, anon;
grant execute on function public.generate_recurring_transactions() to authenticated;

-- A diario a las 00:15 de Costa Rica (06:15 UTC). Idempotente: el nombre reemplaza el job.
select cron.schedule(
  'finanzas-recurring', '15 6 * * *', 'select public.generate_recurring_transactions()'
);

-- ---------------------------------------------------------------------------
-- "Eliminar todos mis datos" (0012) también borra las plantillas.
-- ---------------------------------------------------------------------------
create or replace function public.delete_all_my_data()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or coalesce((select auth.jwt() ->> 'aal'), '') <> 'aal2' then
    raise exception 'aal2 session required' using errcode = '42501';
  end if;
  if not public.has_recent_totp(300) then
    raise exception 'recent TOTP verification required' using errcode = '42501';
  end if;

  delete from public.email_ingest_log where user_id = v_uid;
  delete from public.transactions where user_id = v_uid;
  delete from public.recurring_transactions where user_id = v_uid;
  delete from public.merchant_rules where user_id = v_uid;
  delete from public.budgets where user_id = v_uid;
  delete from public.loans where user_id = v_uid;
  delete from public.savings_goals where user_id = v_uid;
  delete from public.accounts where user_id = v_uid;
  delete from public.categories where user_id = v_uid;
  delete from public.exchange_rates where user_id = v_uid;

  delete from public.profiles where user_id = v_uid;
  insert into public.profiles (user_id) values (v_uid);
end $$;

revoke execute on function public.delete_all_my_data() from public, anon;
grant execute on function public.delete_all_my_data() to authenticated;
