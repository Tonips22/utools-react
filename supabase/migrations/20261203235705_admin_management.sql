-- =====================================================================
-- Fase 6b · Panel de admin: categorías, usuarios, avisos e imágenes huérfanas.
-- Ver openspec/changes/admin-management/design.md.
--
-- Todas las funciones de admin son "security definer" y comprueban
-- is_admin() dentro: la seguridad no depende del cliente.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Categorías: límites de longitud (nombre y slug ya son únicos)
-- ---------------------------------------------------------------------
alter table public.categories
  add constraint categories_nombre_length check (char_length(btrim(nombre)) between 1 and 40),
  add constraint categories_description_length check (description is null or char_length(description) <= 160);

-- ---------------------------------------------------------------------
-- 2. Avisos al admin: cuándo se envió el último email de un post.
--    Lo escribe solo la Edge Function notify-admin (service role).
-- ---------------------------------------------------------------------
alter table public.posts add column notified_at timestamptz;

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

-- Comprobación común: solo el admin
create or replace function public.require_admin()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only the admin can do this' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.require_admin() from public, anon;
grant execute on function public.require_admin() to authenticated;

-- ---------------------------------------------------------------------
-- 3. Usuarios: lista para el admin (datos de auth.users) y cambio de rol
-- ---------------------------------------------------------------------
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

revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

-- Corre como el dueño de la función (no como "authenticated"), así que el
-- trigger protect_profile_admin_flag no la bloquea.
create or replace function public.set_user_admin(p_user uuid, p_admin boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if p_user = auth.uid() and not p_admin then
    raise exception 'You can''t remove your own admin role' using errcode = '42501';
  end if;
  update public.profiles set is_admin = p_admin where id = p_user;
  if not found then
    raise exception 'User not found' using errcode = 'no_data_found';
  end if;
end;
$$;

revoke all on function public.set_user_admin(uuid, boolean) from public, anon;
grant execute on function public.set_user_admin(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 4. Categorías: orden en una sola sentencia y borrado con reasignación
-- ---------------------------------------------------------------------
create or replace function public.reorder_categories(p_ids integer[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  -- La lista tiene que traer todas las categorías, una vez cada una
  if cardinality(p_ids) is distinct from (select count(*) from public.categories)
     or cardinality(p_ids) <> (select count(distinct x) from unnest(p_ids) x)
     or exists (select 1 from unnest(p_ids) x where x not in (select c.id from public.categories c)) then
    raise exception 'The list must contain every category exactly once' using errcode = 'invalid_parameter_value';
  end if;

  update public.categories c
     set sort_order = t.ord
    from unnest(p_ids) with ordinality as t(id, ord)
   where c.id = t.id;
end;
$$;

revoke all on function public.reorder_categories(integer[]) from public, anon;
grant execute on function public.reorder_categories(integer[]) to authenticated;

create or replace function public.delete_category(p_id integer, p_reassign_to integer default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_posts uuid[];
begin
  perform public.require_admin();
  if not exists (select 1 from public.categories where id = p_id) then
    raise exception 'Category not found' using errcode = 'no_data_found';
  end if;

  select array_agg(post_id) into v_posts from public.post_categories where category_id = p_id;

  if v_posts is not null then
    if p_reassign_to is null or p_reassign_to = p_id
       or not exists (select 1 from public.categories where id = p_reassign_to) then
      raise exception 'Choose another category for its posts' using errcode = 'invalid_parameter_value';
    end if;
    -- Primero se quita la categoría de origen y luego se añade la de destino:
    -- así ningún post supera el máximo de 3 (enforce_max_categories).
    delete from public.post_categories where category_id = p_id;
    insert into public.post_categories (post_id, category_id)
      select unnest(v_posts), p_reassign_to
      on conflict do nothing;
  end if;

  delete from public.categories where id = p_id;
end;
$$;

revoke all on function public.delete_category(integer, integer) from public, anon;
grant execute on function public.delete_category(integer, integer) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Imágenes huérfanas: archivos del bucket que no usa ningún post.
--    Solo lectura (Supabase no permite borrar storage.objects con SQL;
--    la app las borra con la API de Storage). Se ignoran las de menos de
--    24 h para no romper un envío en curso.
-- ---------------------------------------------------------------------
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

revoke all on function public.admin_orphan_images() from public, anon;
grant execute on function public.admin_orphan_images() to authenticated;

-- ---------------------------------------------------------------------
-- 6. Storage: el admin puede ver todos los archivos del bucket.
--    La API de Storage borra con "delete … returning", que exige también
--    permiso de lectura: sin esto, post_images_admin_delete no bastaba para
--    borrar archivos de otros usuarios (huérfanas o imágenes de posts ajenos).
-- ---------------------------------------------------------------------
create policy post_images_admin_select on storage.objects
  for select to authenticated
  using (bucket_id = 'post-images' and (select public.is_admin()));
