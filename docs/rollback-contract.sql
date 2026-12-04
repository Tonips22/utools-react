-- =====================================================================
-- PLANTILLA DE VUELTA ATRÁS de la migración 20261204104924_contract.sql
-- NO se aplica sola ni está en supabase/migrations/. Si hiciera falta:
--   1. pnpm db:new revert_contract  y copiar aquí el contenido
--   2. revertir también el front (la versión anterior usa los nombres en español)
--   3. pnpm db:push y desplegar el front a la vez
-- Deja los nombres en español, search_posts y las políticas como estaban.
-- Las mejoras de seguridad (search_path de handle_auth_user_insert) se mantienen.
-- =====================================================================

-- 1. Columnas, restricciones e índices
alter table public.posts rename column title to titulo;
alter table public.posts rename column description to descripcion;
alter table public.posts rename column image to imagen;
alter table public.posts rename column url to enlace;
alter table public.posts rename column status to estado;
alter table public.posts rename column user_id to usuario_id;
alter table public.categories rename column name to nombre;

alter table public.posts rename constraint posts_title_length to posts_titulo_length;
alter table public.posts rename constraint posts_description_length to posts_descripcion_length;
alter table public.posts rename constraint posts_url_http to posts_enlace_http;
alter table public.posts rename constraint posts_status_check to posts_estado_check;
alter table public.posts rename constraint posts_user_id_fkey to posts_usuario_id_fkey;
alter table public.categories rename constraint categories_name_key to categories_nombre_key;
alter table public.categories rename constraint categories_name_length to categories_nombre_length;
alter index public.posts_status_idx rename to posts_estado_idx;
alter index public.posts_user_id_idx rename to posts_usuario_id_idx;
drop index if exists public.posts_reviewed_by_idx;

-- 2. Funciones con los nombres anteriores (copiadas de las migraciones originales)
create or replace function public.enforce_post_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_client boolean := current_user in ('anon', 'authenticated');
  v_admin  boolean := public.is_admin();
begin
  -- Enlaces sin protocolo ("www.example.com") → https://
  if new.enlace is not null and position('://' in new.enlace) = 0 then
    new.enlace := 'https://' || new.enlace;
  end if;
  new.titulo := btrim(new.titulo);

  if v_client and not v_admin then
    -- Usuarios normales: todo vuelve a revisión y no tocan campos de moderación
    new.estado := 'pending';
    if tg_op = 'INSERT' then
      if (select count(*) from public.posts
          where usuario_id = new.usuario_id and estado = 'pending') >= 5 then
        raise exception 'You already have 5 posts waiting for review'
          using errcode = 'check_violation';
      end if;
      new.click_count := 0;
      new.featured := false;
      new.published_at := null;
      new.reviewed_at := null;
      new.reviewed_by := null;
      new.rejection_reason := null;
      new.notified_at := null;
      new.created_at := now();
    else
      new.usuario_id := old.usuario_id;
      new.created_at := old.created_at;
      new.click_count := old.click_count;
      new.featured := old.featured;
      new.published_at := old.published_at;
      new.reviewed_at := old.reviewed_at;
      new.reviewed_by := old.reviewed_by;
      new.rejection_reason := old.rejection_reason;
      new.notified_at := old.notified_at;
    end if;
  elsif v_client and v_admin then
    -- Moderación: registrar quién y cuándo cambia el estado
    if tg_op = 'INSERT' or new.estado is distinct from old.estado then
      new.reviewed_at := now();
      new.reviewed_by := auth.uid();
    end if;
    if new.estado <> 'rejected' then
      new.rejection_reason := null;
    end if;
  end if;

  if new.estado = 'published' and new.published_at is null then
    new.published_at := now();
  end if;

  -- updated_at solo cambia con el contenido (no con los clics ni los avisos)
  if tg_op = 'UPDATE' and (
       new.titulo, new.descripcion, new.enlace, new.imagen, new.thumbnail, new.favicon, new.estado
     ) is distinct from (
       old.titulo, old.descripcion, old.enlace, old.imagen, old.thumbnail, old.favicon, old.estado
     ) then
    new.updated_at := now();
  end if;

  return new;
end;
$$;

create or replace function public.register_click(p_post_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.posts
     set click_count = click_count + 1
   where id = p_post_id and estado = 'published';
$$;

create or replace function public.admin_list_users()
returns table (
  id              uuid,
  email           text,
  name            text,
  avatar_url      text,
  provider        text,
  created_at      timestamptz,
  last_sign_in_at timestamptz,
  is_admin        boolean,
  published_count integer,
  pending_count   integer,
  rejected_count  integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
    select
      u.id,
      u.email::text,
      coalesce(
        nullif(u.raw_user_meta_data->>'full_name', ''),
        nullif(u.raw_user_meta_data->>'name', ''),
        nullif(u.raw_user_meta_data->>'user_name', ''),
        split_part(u.email::text, '@', 1)
      ),
      coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture'),
      coalesce(u.raw_app_meta_data->>'provider', 'email'),
      u.created_at,
      u.last_sign_in_at,
      coalesce(pr.is_admin, false),
      coalesce(c.published, 0),
      coalesce(c.pending, 0),
      coalesce(c.rejected, 0)
    from auth.users u
    left join public.profiles pr on pr.id = u.id
    left join (
      select
        p.usuario_id,
        (count(*) filter (where p.estado = 'published'))::int as published,
        (count(*) filter (where p.estado = 'pending'))::int   as pending,
        (count(*) filter (where p.estado = 'rejected'))::int  as rejected
      from public.posts p
      group by p.usuario_id
    ) c on c.usuario_id = u.id
    order by u.created_at desc;
end;
$$;

create or replace function public.admin_orphan_images()
returns table (name text, size bigint, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
    with used as (
      select split_part(split_part(u.url, '/storage/v1/object/public/post-images/', 2), '?', 1) as path
      from public.posts p
      cross join lateral (values (p.imagen), (p.thumbnail), (p.favicon)) as u(url)
      where u.url like '%/storage/v1/object/public/post-images/%'
    )
    select o.name, coalesce((o.metadata->>'size')::bigint, 0), o.created_at
    from storage.objects o
    where o.bucket_id = 'post-images'
      and o.created_at < now() - interval '24 hours'
      and o.name not in (select used.path from used)
    order by o.created_at;
end;
$$;

CREATE OR REPLACE FUNCTION public.search_posts (
  p_term       text   DEFAULT NULL::text,
  p_categories text[] DEFAULT NULL::text[]
)
  RETURNS SETOF public.posts
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  select p.*
  from public.posts p
  where
    (
      coalesce(trim(p_term), '') = ''
      or p.titulo ilike '%' || trim(p_term) || '%'
      or p.descripcion ilike '%' || trim(p_term) || '%'
    )
    and (
      coalesce(cardinality(p_categories), 0) = 0
      or (
        select count(distinct lower(c.nombre))
        from public.post_categories pc
        join public.categories c on c.id = pc.category_id
        where pc.post_id = p.id
          and lower(c.nombre) = any (p_categories)
      ) = cardinality(p_categories)
    );
$function$;

grant execute on function public.search_posts(text, text[]) to anon, authenticated;

-- 3. Políticas
alter policy posts_select_own on public.posts to public using (auth.uid() = usuario_id);
alter policy posts_update_own on public.posts to public using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);
alter policy posts_delete_own on public.posts to public using (auth.uid() = usuario_id);
alter policy posts_insert_authenticated on public.posts to public with check (auth.uid() = usuario_id);
alter policy post_categories_select_own on public.post_categories to public
  using (exists (select 1 from public.posts where posts.id = post_categories.post_id and posts.usuario_id = auth.uid()));
alter policy post_categories_insert_own on public.post_categories to public
  with check (exists (select 1 from public.posts where posts.id = post_categories.post_id and posts.usuario_id = auth.uid()));
alter policy post_categories_delete_own on public.post_categories to public
  using (exists (select 1 from public.posts where posts.id = post_categories.post_id and posts.usuario_id = auth.uid()));

drop policy post_images_select_own_folder on storage.objects;
create policy "Allow authenticated select" on storage.objects
  for select to authenticated
  using (bucket_id = 'post-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy post_images_delete_own_folder on storage.objects;
create policy "Allow authenticated delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'post-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

grant insert, update, delete on public.profiles to authenticated;
create policy "Profiles: users can insert their own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) is not null and (select auth.uid()) = id);
create policy "Profiles: users can update their own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = id)
  with check ((select auth.uid()) is not null and (select auth.uid()) = id);
create policy "Profiles: users can delete their own" on public.profiles
  for delete to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = id);
