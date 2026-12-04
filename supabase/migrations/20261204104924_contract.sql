-- =====================================================================
-- Fase 7 · Contract: nombres en inglés y limpieza.
-- Ver openspec/changes/contract-and-polish/design.md.
--
-- BREAKING para la API: la app anterior deja de funcionar al aplicarla.
-- Despliegue: fusionar la PR y lanzar `pnpm db:push` en seguida.
-- Vuelta atrás (plantilla, sin aplicar): docs/rollback-contract.sql
--
-- Postgres actualiza solo políticas, índices, checks, claves foráneas y la
-- columna generada url_key al renombrar. Las funciones guardan su código como
-- texto, así que se recrean abajo.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Columnas
-- ---------------------------------------------------------------------
alter table public.posts rename column titulo to title;
alter table public.posts rename column descripcion to description;
alter table public.posts rename column imagen to image;
alter table public.posts rename column enlace to url;
alter table public.posts rename column estado to status;
alter table public.posts rename column usuario_id to user_id;
alter table public.categories rename column nombre to name;

-- ---------------------------------------------------------------------
-- 2. Restricciones e índices con nombre en español
--    (renombrar una restricción unique también renombra su índice)
-- ---------------------------------------------------------------------
alter table public.posts rename constraint posts_titulo_length to posts_title_length;
alter table public.posts rename constraint posts_descripcion_length to posts_description_length;
alter table public.posts rename constraint posts_enlace_http to posts_url_http;
alter table public.posts rename constraint posts_estado_check to posts_status_check;
alter table public.posts rename constraint posts_usuario_id_fkey to posts_user_id_fkey;
alter table public.categories rename constraint categories_nombre_key to categories_name_key;
alter table public.categories rename constraint categories_nombre_length to categories_name_length;
alter index public.posts_estado_idx rename to posts_status_idx;
alter index public.posts_usuario_id_idx rename to posts_user_id_idx;

-- ---------------------------------------------------------------------
-- 3. Funciones que usan las columnas (mismo comportamiento, nombres nuevos)
-- ---------------------------------------------------------------------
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
  if new.url is not null and position('://' in new.url) = 0 then
    new.url := 'https://' || new.url;
  end if;
  new.title := btrim(new.title);

  if v_client and not v_admin then
    -- Usuarios normales: todo vuelve a revisión y no tocan campos de moderación
    new.status := 'pending';
    if tg_op = 'INSERT' then
      if (select count(*) from public.posts
          where user_id = new.user_id and status = 'pending') >= 5 then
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
      new.user_id := old.user_id;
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
    if tg_op = 'INSERT' or new.status is distinct from old.status then
      new.reviewed_at := now();
      new.reviewed_by := auth.uid();
    end if;
    if new.status <> 'rejected' then
      new.rejection_reason := null;
    end if;
  end if;

  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;

  -- updated_at solo cambia con el contenido (no con los clics ni los avisos)
  if tg_op = 'UPDATE' and (
       new.title, new.description, new.url, new.image, new.thumbnail, new.favicon, new.status
     ) is distinct from (
       old.title, old.description, old.url, old.image, old.thumbnail, old.favicon, old.status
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
   where id = p_post_id and status = 'published';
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
        p.user_id,
        (count(*) filter (where p.status = 'published'))::int as published,
        (count(*) filter (where p.status = 'pending'))::int   as pending,
        (count(*) filter (where p.status = 'rejected'))::int  as rejected
      from public.posts p
      group by p.user_id
    ) c on c.user_id = u.id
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
      cross join lateral (values (p.image), (p.thumbnail), (p.favicon)) as u(url)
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

-- ---------------------------------------------------------------------
-- 4. Objetos obsoletos
-- ---------------------------------------------------------------------
-- Búsqueda en servidor de la app antigua: el catálogo se filtra en el navegador.
drop function if exists public.search_posts(text, text[]);

-- Políticas de Storage con los nombres por defecto de Studio → mismo criterio que el resto.
-- (No se puede "alter policy … rename" en storage.objects: la tabla no es de postgres.
-- Se recrean con las mismas condiciones dentro de la misma transacción.)
drop policy "Allow authenticated select" on storage.objects;
create policy post_images_select_own_folder on storage.objects
  for select to authenticated
  using (bucket_id = 'post-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy "Allow authenticated delete" on storage.objects;
create policy post_images_delete_own_folder on storage.objects
  for delete to authenticated
  using (bucket_id = 'post-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Perfiles: los crea el trigger de auth.users, el rol solo cambia con set_user_admin()
-- y se borran en cascada con la cuenta (delete_my_account). El cliente solo los lee.
drop policy if exists "Profiles: users can insert their own" on public.profiles;
drop policy if exists "Profiles: users can update their own" on public.profiles;
drop policy if exists "Profiles: users can delete their own" on public.profiles;
revoke insert, update, delete on public.profiles from authenticated;

-- ---------------------------------------------------------------------
-- 5. Revisión de seguridad: funciones con privilegios del dueño
-- ---------------------------------------------------------------------
-- Trigger de alta de perfiles: era la única "security definer" sin search_path fijo.
alter function public.handle_auth_user_insert() set search_path = '';
-- Es una función de trigger: nadie necesita ejecutarla directamente.
revoke execute on function public.handle_auth_user_insert() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. Asesores de Supabase (rendimiento): mismas reglas, evaluadas mejor
-- ---------------------------------------------------------------------
-- auth.uid() dentro de (select …) se calcula una vez por consulta, no por fila.
-- Solo para "authenticated": para anon auth.uid() es null y nunca coincidían.
alter policy posts_select_own on public.posts to authenticated
  using ((select auth.uid()) = user_id);
alter policy posts_update_own on public.posts to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter policy posts_delete_own on public.posts to authenticated
  using ((select auth.uid()) = user_id);
alter policy posts_insert_authenticated on public.posts to authenticated
  with check ((select auth.uid()) = user_id);
alter policy post_categories_select_own on public.post_categories to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid())));
alter policy post_categories_insert_own on public.post_categories to authenticated
  with check (exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid())));
alter policy post_categories_delete_own on public.post_categories to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid())));

-- Clave foránea sin índice (posts.reviewed_by → auth.users): lo pide el borrado de usuarios
create index posts_reviewed_by_idx on public.posts (reviewed_by);
