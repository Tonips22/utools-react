-- Fase 5: el usuario puede borrar su propia cuenta desde /account.
--
-- Borra la fila de auth.users; las claves foráneas con "on delete cascade"
-- se llevan el perfil, los posts (y sus categorías) y los favoritos.
-- Las imágenes de Storage las borra antes la app con la API de Storage
-- (Supabase no permite borrar storage.objects directamente desde SQL).
-- El admin no puede borrarse a sí mismo: dejaría la app sin moderación.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if public.is_admin() then
    raise exception 'The admin account can''t be deleted from the app' using errcode = '42501';
  end if;

  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

comment on function public.delete_my_account() is
  'Borra la cuenta del usuario actual (y en cascada su perfil, posts y favoritos). No disponible para el admin.';
