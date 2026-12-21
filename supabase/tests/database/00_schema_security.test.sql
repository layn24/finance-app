-- Invariantes de seguridad del esquema public: aplican a TODA tabla, también a las futuras.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

-- RLS habilitado y forzado en todas las tablas
select is(
  array(
    select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and not (c.relrowsecurity and c.relforcerowsecurity)
    order by 1
  ),
  '{}'::text[],
  'todas las tablas de public tienen RLS habilitado y forzado'
);

-- anon sin ningún privilegio sobre tablas y vistas
select is(
  array(
    select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'v', 'm')
      and has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate, references, trigger')
    order by 1
  ),
  '{}'::text[],
  'anon no tiene privilegios sobre tablas ni vistas de public'
);

-- TRUNCATE ignora RLS: authenticated no debe tenerlo
select is(
  array(
    select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and has_table_privilege('authenticated', c.oid, 'truncate')
    order by 1
  ),
  '{}'::text[],
  'authenticated no puede hacer TRUNCATE en ninguna tabla'
);

-- Vistas con security_invoker
select is(
  array(
    select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'v'
      and not coalesce('security_invoker=true' = any (c.reloptions), false)
    order by 1
  ),
  '{}'::text[],
  'todas las vistas usan security_invoker'
);

-- user_id con default auth.uid() (excepto tablas solo de service_role, que no tienen user_id)
select is(
  array(
    select a.attrelid::regclass::text
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    join pg_namespace n on n.oid = c.relnamespace
    left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where n.nspname = 'public' and c.relkind = 'r' and a.attname = 'user_id' and not a.attisdropped
      and (not a.attnotnull or coalesce(pg_get_expr(d.adbin, d.adrelid), '') <> 'auth.uid()')
    order by 1
  ),
  '{}'::text[],
  'user_id es not null con default auth.uid() en todas las tablas'
);

select is(
  array(
    select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'user_id')
    order by 1
  ),
  array['ingest_rate_limit']::text[],
  'la única tabla sin user_id es ingest_rate_limit (solo service_role)'
);

-- Políticas: 4 por operación, todas exigen aal2 vía is_owner_aal2, solo para authenticated
select is(
  array(
    select tablename || ':' || string_agg(cmd, ',' order by cmd)
    from pg_policies where schemaname = 'public'
    group by tablename order by tablename
  ),
  array[
    'accounts:DELETE,INSERT,SELECT,UPDATE',
    'budgets:DELETE,INSERT,SELECT,UPDATE',
    'categories:DELETE,INSERT,SELECT,UPDATE',
    'email_ingest_log:SELECT,UPDATE',
    'exchange_rates:DELETE,INSERT,SELECT,UPDATE',
    'loan_payments:DELETE,INSERT,SELECT,UPDATE',
    'loans:DELETE,INSERT,SELECT,UPDATE',
    'merchant_rules:DELETE,INSERT,SELECT,UPDATE',
    'profiles:DELETE,INSERT,SELECT,UPDATE',
    'recurring_transactions:DELETE,INSERT,SELECT,UPDATE',
    'savings_goals:DELETE,INSERT,SELECT,UPDATE',
    'savings_movements:DELETE,INSERT,SELECT,UPDATE',
    'transactions:DELETE,INSERT,SELECT,UPDATE'
  ],
  'cada tabla tiene exactamente las políticas esperadas'
);

select is(
  array(
    select tablename || '.' || policyname from pg_policies
    where schemaname = 'public'
      and (roles <> '{authenticated}'
        or coalesce(qual, '') !~ 'is_owner_aal2\(user_id\)' and cmd <> 'INSERT'
        or coalesce(with_check, '') !~ 'is_owner_aal2\(user_id\)' and cmd in ('INSERT', 'UPDATE'))
    order by 1
  ),
  '{}'::text[],
  'todas las políticas son para authenticated y usan is_owner_aal2(user_id)'
);

-- Funciones: security definer solo con justificación; search_path fijado en todas
select is(
  array(
    select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef order by 1
  ),
  -- delete_all_my_data (0012): borra email_ingest_log, que authenticated no puede tocar; solo
  -- actúa sobre auth.uid() y exige aal2 + TOTP reciente (ver 09_delete_all_my_data).
  array['delete_all_my_data', 'handle_new_user']::text[],
  'security definer solo en handle_new_user y delete_all_my_data (justificadas)'
);

select is(
  array(
    select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and not coalesce('search_path=""' = any (p.proconfig), false)
    order by 1
  ),
  '{}'::text[],
  'todas las funciones de public fijan search_path vacío'
);

select ok(
  not has_function_privilege('authenticated', 'public.handle_new_user()', 'execute'),
  'authenticated no puede ejecutar handle_new_user'
);

select * from finish();
rollback;
