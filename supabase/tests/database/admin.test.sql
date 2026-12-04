-- Fase 6b: funciones del panel de admin. Se ejecuta con `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

-- ── Datos ────────────────────────────────────────────────────────────
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'admin@test.local', '{"full_name":"Admin"}', '{"provider":"github"}'),
  ('22222222-2222-2222-2222-222222222222', 'alice@test.local', '{"name":"Alice"}', '{"provider":"google"}'),
  ('33333333-3333-3333-3333-333333333333', 'bob@test.local', '{}', '{}');
update public.profiles set is_admin = true where id = '11111111-1111-1111-1111-111111111111';

insert into public.categories (id, name, slug, sort_order) values
  (9001, 'Cat A', 'cat-a', 101),
  (9002, 'Cat B', 'cat-b', 102),
  (9003, 'Cat C', 'cat-c', 103),
  (9004, 'Cat D', 'cat-d', 104);
insert into public.posts (id, title, url, status, user_id, image) values
  ('cccccccc-0000-0000-0000-000000000001', 'P1', 'https://p1.test', 'published', '22222222-2222-2222-2222-222222222222',
   'http://127.0.0.1:55321/storage/v1/object/public/post-images/22222222-2222-2222-2222-222222222222/used.webp'),
  ('cccccccc-0000-0000-0000-000000000002', 'P2', 'https://p2.test', 'pending', '22222222-2222-2222-2222-222222222222', null),
  ('cccccccc-0000-0000-0000-000000000003', 'P3', 'https://p3.test', 'rejected', '33333333-3333-3333-3333-333333333333', null);
-- P1: A + B · P2: A + C + D (3, el máximo) · P3: B
insert into public.post_categories (post_id, category_id) values
  ('cccccccc-0000-0000-0000-000000000001', 9001),
  ('cccccccc-0000-0000-0000-000000000001', 9002),
  ('cccccccc-0000-0000-0000-000000000002', 9001),
  ('cccccccc-0000-0000-0000-000000000002', 9003),
  ('cccccccc-0000-0000-0000-000000000002', 9004),
  ('cccccccc-0000-0000-0000-000000000003', 9002);

-- El bucket lo crea el servicio de Storage (supabase start); en CI solo arranca la BD.
insert into storage.buckets (id, name, public) values ('post-images', 'post-images', true) on conflict (id) do nothing;
insert into storage.objects (bucket_id, name, created_at, metadata) values
  ('post-images', '22222222-2222-2222-2222-222222222222/used.webp',   now() - interval '3 days', '{"size": 100}'),
  ('post-images', '22222222-2222-2222-2222-222222222222/orphan.webp', now() - interval '3 days', '{"size": 200}'),
  ('post-images', '22222222-2222-2222-2222-222222222222/recent.webp', now() - interval '1 hour', '{"size": 300}');

create function pg_temp.login(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- ── Sin permisos: anon y usuarios normales ───────────────────────────
set local role anon;
select throws_ok($$ select * from public.admin_list_users() $$, '42501', null, 'anon no puede listar usuarios');
reset role;

select pg_temp.login('22222222-2222-2222-2222-222222222222');
select throws_ok($$ select * from public.admin_list_users() $$, '42501', null, 'un usuario no puede listar usuarios');
select throws_ok($$ select public.set_user_admin('22222222-2222-2222-2222-222222222222', true) $$, '42501', null,
  'un usuario no puede hacerse admin');
select throws_ok($$ select public.reorder_categories(array[9001]) $$, '42501', null, 'un usuario no puede reordenar');
select throws_ok($$ select public.delete_category(9004, 9001) $$, '42501', null, 'un usuario no puede borrar categorías');
select throws_ok($$ select * from public.admin_orphan_images() $$, '42501', null, 'un usuario no puede listar huérfanas');
-- Columnas protegidas: el trigger las conserva
update public.posts set notified_at = '2000-01-01' where id = 'cccccccc-0000-0000-0000-000000000002';
select throws_ok($$ update public.profiles set is_admin = true where id = '22222222-2222-2222-2222-222222222222' $$,
  '42501', null, 'el cliente no puede modificar perfiles');
reset role;
select is((select notified_at from public.posts where id = 'cccccccc-0000-0000-0000-000000000002'), null,
  'un usuario no puede cambiar notified_at');
select is((select is_admin from public.profiles where id = '22222222-2222-2222-2222-222222222222'), false,
  'un usuario no puede cambiarse is_admin');

-- ── Lista de usuarios ────────────────────────────────────────────────
select pg_temp.login('11111111-1111-1111-1111-111111111111');
select is((select count(*)::int from public.admin_list_users()
            where id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333')),
  3, 'el admin ve a todos los usuarios');
select is((select name || '|' || provider || '|' || published_count || pending_count || rejected_count
             from public.admin_list_users() where id = '22222222-2222-2222-2222-222222222222'),
  'Alice|google|110', 'nombre, proveedor y recuentos por estado');
select is((select name || '|' || provider from public.admin_list_users() where id = '33333333-3333-3333-3333-333333333333'),
  'bob|email', 'sin metadatos: nombre del email y proveedor "email"');

-- ── Roles ────────────────────────────────────────────────────────────
select lives_ok($$ select public.set_user_admin('22222222-2222-2222-2222-222222222222', true) $$, 'el admin concede el rol');
select is((select is_admin from public.profiles where id = '22222222-2222-2222-2222-222222222222'), true, 'Alice es admin');
select lives_ok($$ select public.set_user_admin('22222222-2222-2222-2222-222222222222', false) $$, 'el admin quita el rol');
select throws_ok($$ select public.set_user_admin('11111111-1111-1111-1111-111111111111', false) $$, '42501', null,
  'el admin no puede quitarse el rol');
select is((select is_admin from public.profiles where id = '11111111-1111-1111-1111-111111111111'), true, 'sigue siendo admin');

-- ── Orden ────────────────────────────────────────────────────────────
select throws_ok($$ select public.reorder_categories(array[9001, 9002]) $$, '22023', null,
  'reordenar exige todas las categorías');
select lives_ok($$ select public.reorder_categories(
    array[9004, 9003] || (select array_agg(id order by sort_order) from public.categories where id not in (9003, 9004))) $$,
  'reordenar con la lista completa');
select is((select array_agg(id order by sort_order) from (select id, sort_order from public.categories order by sort_order limit 2) s),
  array[9004, 9003], 'el orden queda como se pidió');

-- ── Borrado con reasignación ─────────────────────────────────────────
select throws_ok($$ select public.delete_category(9001) $$, '22023', null, 'con posts hay que elegir destino');
-- Borrar A → B: P1 ya tenía B (no se duplica); P2 tenía 3 y pasa a C + D + B
select lives_ok($$ select public.delete_category(9001, 9002) $$, 'borrar reasignando');
select is((select array_agg(category_id order by category_id) from public.post_categories
            where post_id = 'cccccccc-0000-0000-0000-000000000002'),
  array[9002, 9003, 9004], 'el post con 3 categorías recibe la de destino sin pasarse');
select is((select count(*)::int from public.post_categories where post_id = 'cccccccc-0000-0000-0000-000000000001'), 1,
  'sin duplicados en el post que ya tenía la de destino');

-- ── Huérfanas ────────────────────────────────────────────────────────
select is((select array_agg(name) from public.admin_orphan_images() where name like '22222222-%'),
  array['22222222-2222-2222-2222-222222222222/orphan.webp'], 'solo cuenta las antiguas que no usa ningún post');
-- La API de Storage necesita poder leer un archivo para borrarlo
select is((select count(*)::int from storage.objects where name like '22222222-%'), 3, 'el admin ve los archivos de otros usuarios');
reset role;
select pg_temp.login('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from storage.objects where name like '22222222-%'), 0, 'un usuario no ve los archivos de otro');
reset role;

select * from finish();
rollback;
