-- 0009 — Fase 9: importación de comprobantes desde Gmail.
--   * email_ingest_log: pista del asunto (≤ 80 caracteres, nunca el cuerpo) para los correos que
--     el parser no reconoce, y dismissed_at para descartarlos desde "Por revisar".
--     El cliente SOLO puede actualizar dismissed_at (privilegio por columna + política aal2).
--   * ingest_rate_hit(): contador por ventana de 10 minutos; solo lo ejecuta la Edge Function
--     (service_role).

alter table public.email_ingest_log
  add column subject_hint text check (char_length(subject_hint) <= 80),
  add column dismissed_at timestamptz;

create policy email_ingest_log_update on public.email_ingest_log
  for update to authenticated
  using (public.is_owner_aal2(user_id))
  with check (public.is_owner_aal2(user_id));

grant update (dismissed_at) on public.email_ingest_log to authenticated;

create index email_ingest_log_open_idx on public.email_ingest_log (user_id, received_at desc)
  where result = 'unparsed' and dismissed_at is null;

-- Rate limit: devuelve el número de solicitudes en la ventana actual de 10 minutos.
create or replace function public.ingest_rate_hit()
returns integer
language sql
security invoker
set search_path = ''
as $$
  insert into public.ingest_rate_limit as r (window_start, hits)
  values (date_bin('10 minutes', now(), timestamptz '2000-01-01'), 1)
  on conflict (window_start) do update set hits = r.hits + 1
  returning r.hits;
$$;

revoke execute on function public.ingest_rate_hit() from public, anon, authenticated;
grant execute on function public.ingest_rate_hit() to service_role;

-- Limpieza: las ventanas viejas no sirven para nada.
create or replace function public.ingest_rate_cleanup()
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.ingest_rate_limit where window_start < now() - interval '1 day';
$$;

revoke execute on function public.ingest_rate_cleanup() from public, anon, authenticated;
grant execute on function public.ingest_rate_cleanup() to service_role;
