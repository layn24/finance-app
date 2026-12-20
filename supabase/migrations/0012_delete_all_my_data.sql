-- 0012 — "Eliminar todos mis datos" (docs/SEGURIDAD.md §8).
--   Borra todas las filas del usuario que llama y deja su perfil con los valores por defecto.
--   Conserva el usuario de Auth y su factor TOTP: puede seguir entrando y empezar de cero.
--
--   security definer, justificado:
--     * email_ingest_log no admite DELETE desde `authenticated` (solo el servidor escribe ahí);
--     * hace todo en una sola transacción con un orden que no choca con las FK ni los triggers.
--   Límites: solo filas con user_id = auth.uid() (nunca un parámetro), exige aal2 y un TOTP
--   verificado hace ≤ 5 minutos según el claim `amr` del JWT (firmado por Auth: el cliente no
--   puede inventarlo). La app pide el código justo antes de llamar.

create or replace function public.has_recent_totp(max_age_seconds integer default 300)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from jsonb_array_elements(
      case jsonb_typeof((select auth.jwt()) -> 'amr')
        when 'array' then (select auth.jwt()) -> 'amr'
        else '[]'::jsonb
      end
    ) as claim
    where claim ->> 'method' = 'totp'
      and (claim ->> 'timestamp') ~ '^\d+$'
      and (claim ->> 'timestamp')::bigint >= extract(epoch from now())::bigint - max_age_seconds
  );
$$;

revoke execute on function public.has_recent_totp(integer) from public, anon;
grant execute on function public.has_recent_totp(integer) to authenticated;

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

  -- Hijos antes que padres. Borrar las metas y los préstamos arrastra (cascade) sus aportes y
  -- pagos; el trigger de saldo de ahorros no valida cuando la meta ya no existe.
  delete from public.email_ingest_log where user_id = v_uid;
  delete from public.transactions where user_id = v_uid;
  delete from public.merchant_rules where user_id = v_uid;
  delete from public.budgets where user_id = v_uid;
  delete from public.loans where user_id = v_uid;
  delete from public.savings_goals where user_id = v_uid;
  delete from public.accounts where user_id = v_uid;
  delete from public.categories where user_id = v_uid;
  delete from public.exchange_rates where user_id = v_uid;

  -- Perfil a valores por defecto (la app lo necesita; lo crea handle_new_user al registrarse).
  delete from public.profiles where user_id = v_uid;
  insert into public.profiles (user_id) values (v_uid);
end $$;

revoke execute on function public.delete_all_my_data() from public, anon;
grant execute on function public.delete_all_my_data() to authenticated;
