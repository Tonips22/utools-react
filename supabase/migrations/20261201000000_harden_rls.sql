-- =====================================================================
-- Fase 0 · Endurecer RLS y Storage
-- Ejecutar UNA vez en Supabase → SQL Editor.
--
-- Arregla:
--   1. Cualquier usuario podía hacerse admin (update de profiles.is_admin).
--   2. Cualquier usuario podía publicarse sus posts sin moderación
--      (insert/update con estado = 'published').
--   3. Cualquier usuario logueado podía crear/editar/borrar categorías.
--   4. Cualquiera podía vincular categorías a posts ajenos
--      (policy de insert en post_categories con check = true).
--   5. Cualquiera (incluso anónimo) podía borrar posts 'refused' de >30 días.
--   6. Cualquier usuario podía subir ficheros a carpetas ajenas en Storage,
--      sin límite de tamaño ni tipo.
--   7. Enlaces sin protocolo / con protocolos peligrosos (javascript:).
-- Además añade políticas de administrador (necesarias para la Fase 3).
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- Helper: ¿el usuario actual es admin?
-- security definer para poder leer profiles sin entrar en bucles de RLS.
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = (select auth.uid())),
    false
  );
$$;

-- ---------------------------------------------------------------------
-- PROFILES: nadie puede cambiarse is_admin desde la API.
-- (Desde el SQL Editor, como postgres, sí se puede.)
-- ---------------------------------------------------------------------
create or replace function public.protect_profile_admin_flag()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.is_admin := false;
    else
      new.is_admin := old.is_admin;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_admin_flag on public.profiles;
create trigger protect_profile_admin_flag
  before insert or update on public.profiles
  for each row execute function public.protect_profile_admin_flag();

drop policy if exists "Profiles: admins can select all" on public.profiles;
create policy "Profiles: admins can select all" on public.profiles
  for select to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------
-- POSTS: moderación forzada en BD + normalización del enlace.
-- ---------------------------------------------------------------------
create or replace function public.enforce_post_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Enlaces sin protocolo ("www.example.com") → https://
  if new.enlace is not null and position('://' in new.enlace) = 0 then
    new.enlace := 'https://' || new.enlace;
  end if;

  -- Usuarios normales: todo lo que crean o editan vuelve a revisión,
  -- y no pueden cambiar el autor ni la fecha.
  if current_user in ('anon', 'authenticated') and not public.is_admin() then
    new.estado := 'pending';
    if tg_op = 'UPDATE' then
      new.usuario_id := old.usuario_id;
      new.created_at := old.created_at;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_post_rules on public.posts;
create trigger enforce_post_rules
  before insert or update on public.posts
  for each row execute function public.enforce_post_rules();

-- Normalizar enlaces existentes sin protocolo (corre como postgres,
-- así que el trigger no toca el estado).
update public.posts
   set enlace = 'https://' || enlace
 where enlace is not null and position('://' in enlace) = 0;

-- Solo http(s). NOT VALID: se aplica a filas nuevas/editadas sin
-- revalidar las existentes.
alter table public.posts drop constraint if exists posts_enlace_http;
alter table public.posts
  add constraint posts_enlace_http check (enlace ~* '^https?://') not valid;

-- Políticas duplicadas / peligrosas
drop policy if exists "allow insert by owner" on public.posts;     -- duplicada de posts_insert_authenticated
drop policy if exists "delete_old_rejected_posts" on public.posts; -- permitía a cualquiera borrar posts ajenos

-- Admin
drop policy if exists posts_admin_select on public.posts;
drop policy if exists posts_admin_update on public.posts;
drop policy if exists posts_admin_delete on public.posts;
create policy posts_admin_select on public.posts
  for select to authenticated using ((select public.is_admin()));
create policy posts_admin_update on public.posts
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy posts_admin_delete on public.posts
  for delete to authenticated using ((select public.is_admin()));

-- ---------------------------------------------------------------------
-- POST_CATEGORIES
-- ---------------------------------------------------------------------
drop policy if exists "allow insert by owner" on public.post_categories; -- with check (true)

drop policy if exists post_categories_admin_all on public.post_categories;
create policy post_categories_admin_all on public.post_categories
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------------
-- CATEGORIES: solo admins modifican.
-- ---------------------------------------------------------------------
drop policy if exists categories_modify_authenticated on public.categories;
drop policy if exists categories_admin_all on public.categories;
create policy categories_admin_all on public.categories
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------------
-- STORAGE (bucket post-images)
-- ---------------------------------------------------------------------
drop policy if exists "authenticated_can_upload_post_images" on storage.objects;
drop policy if exists "post_images_insert_own_folder" on storage.objects;
create policy "post_images_insert_own_folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'post-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Allow authenticated update" on storage.objects;
drop policy if exists "post_images_update_own_folder" on storage.objects;
create policy "post_images_update_own_folder" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'post-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'post-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "post_images_admin_delete" on storage.objects;
create policy "post_images_admin_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'post-images' and (select public.is_admin()));

-- Límite de tamaño y tipo en el propio bucket (200 KB, solo webp).
update storage.buckets
   set file_size_limit = 204800,
       allowed_mime_types = array['image/webp']
 where id = 'post-images';

commit;
