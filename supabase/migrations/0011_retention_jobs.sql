-- 0011 — Fase 11: retención (docs/SEGURIDAD.md §8).
--   * email_ingest_log: se borra lo de más de 90 días (solo es bitácora técnica; los
--     movimientos importados viven en transactions y no se tocan).
--   * ingest_rate_limit: ventanas de más de 1 día no sirven para nada.
-- Corre a diario con pg_cron (incluido en Supabase), dentro de la base: sin claves fuera.

create extension if not exists pg_cron with schema pg_catalog;

create or replace function public.run_retention()
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.email_ingest_log where received_at < now() - interval '90 days';
  delete from public.ingest_rate_limit where window_start < now() - interval '1 day';
$$;

revoke execute on function public.run_retention() from public, anon, authenticated;

-- Idempotente: cron.schedule con nombre reemplaza el job si ya existe.
select cron.schedule('finanzas-retention', '41 9 * * *', 'select public.run_retention()');
