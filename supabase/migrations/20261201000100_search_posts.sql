-- =====================================================================
-- Fase 1 · Búsqueda paginada en servidor
-- Ejecutar en Supabase → SQL Editor ANTES de desplegar el frontend nuevo.
--
-- Filtra por texto (título o descripción) y por categorías con lógica AND
-- (el post debe tener TODAS las categorías pedidas). Devuelve filas de
-- posts, así que desde el cliente se puede encadenar .select() con
-- relaciones, .eq(), .order() y .range() como en una tabla normal.
-- Es security invoker (por defecto): respeta RLS.
-- =====================================================================

create or replace function public.search_posts(
  p_term text default null,
  p_categories text[] default null
)
returns setof public.posts
language sql
stable
set search_path = ''
as $$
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
$$;
