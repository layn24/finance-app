-- Fase 11: retención diaria con pg_cron. Datos ficticios.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

insert into auth.users (id, aud, role, email) values
  ('11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated', 'a@example.test');

insert into public.email_ingest_log (user_id, message_id_hash, result, received_at) values
  ('11111111-1111-1111-1111-111111111111', repeat('1', 64), 'created', now() - interval '91 days'),
  ('11111111-1111-1111-1111-111111111111', repeat('2', 64), 'created', now() - interval '89 days'),
  ('11111111-1111-1111-1111-111111111111', repeat('3', 64), 'unparsed', now());
insert into public.ingest_rate_limit (window_start, hits) values
  (now() - interval '2 days', 5),
  (date_bin('10 minutes', now(), timestamptz '2000-01-01'), 1)
on conflict do nothing;

select is((select count(*)::int from cron.job where jobname = 'finanzas-retention'
           and command = 'select public.run_retention()'), 1,
  'el job diario de retención está programado');

select public.run_retention();

select is((select count(*)::int from public.email_ingest_log
           where user_id = '11111111-1111-1111-1111-111111111111'), 2,
  'borra la bitácora de más de 90 días y conserva la reciente');
select is((select count(*)::int from public.ingest_rate_limit where window_start < now() - interval '1 day'), 0,
  'borra ventanas viejas del rate limit');
select is((select count(*)::int from public.ingest_rate_limit), 1, 'conserva la ventana actual');

set local role authenticated;
select throws_ok($$ select public.run_retention() $$, '42501', null,
  'authenticated no puede ejecutar la retención');
reset role;
set local role anon;
select throws_ok($$ select public.run_retention() $$, '42501', null,
  'anon no puede ejecutar la retención');

select * from finish();
rollback;
