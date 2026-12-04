-- Reglas del modelo de datos v2 (Fase 1). Se ejecuta con `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

-- ── Datos ────────────────────────────────────────────────────────────
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'admin@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'alice@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'bob@test.local');
update public.profiles set is_admin = true where id = '11111111-1111-1111-1111-111111111111';

insert into public.posts (id, title, url, status, user_id) values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Published', 'https://published.test/', 'published', '22222222-2222-2222-2222-222222222222'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'Pending',   'https://pending.test',    'pending',   '22222222-2222-2222-2222-222222222222');

create function pg_temp.login(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- ── Campos de moderación protegidos ──────────────────────────────────
select pg_temp.login('22222222-2222-2222-2222-222222222222');
insert into public.posts (id, title, url, user_id, click_count, featured, rejection_reason)
values ('bbbbbbbb-0000-0000-0000-000000000003', '  Spaced title  ', 'https://new.test', '22222222-2222-2222-2222-222222222222', 999, true, 'x');
reset role;
select results_eq(
  $$ select title, click_count, featured, rejection_reason from public.posts where id = 'bbbbbbbb-0000-0000-0000-000000000003' $$,
  $$ values ('Spaced title'::text, 0, false, null::text) $$,
  'al crear, el usuario no puede fijar clics, destacado ni motivo; el título se recorta');

select pg_temp.login('22222222-2222-2222-2222-222222222222');
update public.posts set click_count = 500, featured = true where id = 'bbbbbbbb-0000-0000-0000-000000000001';
reset role;
select results_eq(
  $$ select click_count, featured from public.posts where id = 'bbbbbbbb-0000-0000-0000-000000000001' $$,
  $$ values (0, false) $$,
  'al editar, el usuario no puede cambiar clics ni destacado');

-- ── Clics ────────────────────────────────────────────────────────────
-- (la edición anterior de alice lo devolvió a revisión: se vuelve a publicar)
update public.posts set status = 'published' where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.posts set updated_at = '2020-01-01' where id = 'bbbbbbbb-0000-0000-0000-000000000001';
set local role anon;
select public.register_click('bbbbbbbb-0000-0000-0000-000000000001');
select public.register_click('bbbbbbbb-0000-0000-0000-000000000001');
select public.register_click('bbbbbbbb-0000-0000-0000-000000000002');
reset role;
select is((select click_count from public.posts where id = 'bbbbbbbb-0000-0000-0000-000000000001'), 2,
  'anon puede registrar clics en posts publicados');
select is((select click_count from public.posts where id = 'bbbbbbbb-0000-0000-0000-000000000002'), 0,
  'los clics en posts no publicados se ignoran');
select is((select updated_at from public.posts where id = 'bbbbbbbb-0000-0000-0000-000000000001'), '2020-01-01'::timestamptz,
  'un clic no cambia updated_at');

-- ── Duplicados ───────────────────────────────────────────────────────
-- Mismos casos que src/lib/urlKey.test.ts (réplica en TS para avisar antes de enviar)
select is(
  array(select public.url_key(u) from unnest(array[
    'http://www.Published.test', 'https://squoosh.app/', 'HTTPS://WWW.Squoosh.app//',
    '  https://example.com/docs#intro', 'https://example.com/a?b=C', 'https://wwwexample.com',
    'https://sub.www.example.com/', 'example.com/Path/'
  ]) with ordinality as t(u, i) order by i),
  array['published.test', 'squoosh.app', 'squoosh.app', 'example.com/docs', 'example.com/a?b=c',
        'wwwexample.com', 'sub.www.example.com', 'example.com/path'],
  'url_key normaliza igual que urlKey() en TS');
select throws_ok(
  $$ insert into public.posts (title, url, user_id) values ('Dup', 'http://www.Published.test', '33333333-3333-3333-3333-333333333333') $$,
  '23505', null, 'no se puede repetir una URL (ignora protocolo, www, mayúsculas y barra final)');

-- ── Categorías ───────────────────────────────────────────────────────
select pg_temp.login('22222222-2222-2222-2222-222222222222');
insert into public.post_categories (post_id, category_id)
  select 'bbbbbbbb-0000-0000-0000-000000000003', id from public.categories order by id limit 3;
select throws_ok(
  $$ insert into public.post_categories (post_id, category_id)
     select 'bbbbbbbb-0000-0000-0000-000000000003', id from public.categories order by id offset 3 limit 1 $$,
  '23514', null, 'un post no puede tener más de 3 categorías');
select throws_ok(
  $$ insert into public.post_categories (post_id, category_id)
     select 'bbbbbbbb-0000-0000-0000-000000000002', id from public.categories order by id limit 4 $$,
  '23514', null, 'tampoco insertando 4 de golpe');

-- ── Límite de pendientes ─────────────────────────────────────────────
-- alice ya tiene 2 pendientes ('Pending' y 'Spaced title'): puede crear 3 más
insert into public.posts (title, url, user_id)
  select 'Bulk ' || i, 'https://bulk' || i || '.test', '22222222-2222-2222-2222-222222222222' from generate_series(1, 3) i;
select throws_ok(
  $$ insert into public.posts (title, url, user_id) values ('Sixth', 'https://sixth.test', '22222222-2222-2222-2222-222222222222') $$,
  '23514', null, 'máximo 5 posts pendientes por usuario');

-- ── Moderación (admin) ───────────────────────────────────────────────
reset role;
select pg_temp.login('11111111-1111-1111-1111-111111111111');
update public.posts set status = 'rejected', rejection_reason = 'Broken link' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
reset role;
select results_eq(
  $$ select status, rejection_reason, reviewed_by from public.posts where id = 'bbbbbbbb-0000-0000-0000-000000000002' $$,
  $$ values ('rejected'::text, 'Broken link'::text, '11111111-1111-1111-1111-111111111111'::uuid) $$,
  'el admin rechaza con motivo y queda registrado quién revisó');

-- El autor corrige el post rechazado: vuelve a pendiente y conserva el motivo
select pg_temp.login('22222222-2222-2222-2222-222222222222');
update public.posts set url = 'https://pending-fixed.test' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
reset role;
select results_eq(
  $$ select status, rejection_reason from public.posts where id = 'bbbbbbbb-0000-0000-0000-000000000002' $$,
  $$ values ('pending'::text, 'Broken link'::text) $$,
  'al editar un rechazado vuelve a revisión y el autor sigue viendo el motivo');

select pg_temp.login('11111111-1111-1111-1111-111111111111');
update public.posts set status = 'published', featured = true where id = 'bbbbbbbb-0000-0000-0000-000000000002';
reset role;
select results_eq(
  $$ select status, rejection_reason, featured, published_at is not null from public.posts where id = 'bbbbbbbb-0000-0000-0000-000000000002' $$,
  $$ values ('published'::text, null::text, true, true) $$,
  'al publicar se borra el motivo, se fija published_at y el admin puede destacar');

select pg_temp.login('11111111-1111-1111-1111-111111111111');
insert into public.posts (id, title, url, status, user_id)
values ('bbbbbbbb-0000-0000-0000-000000000009', 'Admin post', 'https://admin.test', 'published', '11111111-1111-1111-1111-111111111111');
reset role;
select is((select status from public.posts where id = 'bbbbbbbb-0000-0000-0000-000000000009'), 'published',
  'el admin publica directamente');

-- ── Favoritos ────────────────────────────────────────────────────────
select pg_temp.login('22222222-2222-2222-2222-222222222222');
insert into public.bookmarks (post_id) values ('bbbbbbbb-0000-0000-0000-000000000001');
reset role;
select is((select user_id from public.bookmarks where post_id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  '22222222-2222-2222-2222-222222222222'::uuid, 'el favorito se asigna al usuario actual');

select pg_temp.login('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.bookmarks), 0, 'nadie ve los favoritos ajenos');
select throws_ok(
  $$ insert into public.bookmarks (user_id, post_id) values ('22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000009') $$,
  '42501', null, 'no se pueden crear favoritos para otro usuario');
delete from public.bookmarks;
reset role;
select is((select count(*)::int from public.bookmarks), 1, 'nadie borra favoritos ajenos');

set local role anon;
select throws_ok($$ select * from public.bookmarks $$, '42501', null, 'anon no accede a favoritos');
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon no accede a perfiles');
select throws_ok($$ delete from public.categories $$, '42501', null, 'anon no puede borrar (sin permiso, no solo por RLS)');
reset role;

-- ── Categorías: datos de la migración ────────────────────────────────
select is((select count(*)::int from public.categories where slug is not null), 17, 'hay 17 categorías con slug');

-- ── Contract (Fase 7): nombres en inglés y sin objetos obsoletos ─────
select has_column('public', 'posts', c, 'posts.' || c || ' existe')
  from unnest(array['title', 'description', 'image', 'url', 'status', 'user_id']) c;
select has_column('public', 'categories', 'name', 'categories.name existe');
select hasnt_column('public', 'posts', 'titulo', 'posts.titulo ya no existe');
select hasnt_column('public', 'categories', 'nombre', 'categories.nombre ya no existe');
select hasnt_function('public', 'search_posts', 'search_posts ya no existe');
-- Ningún objeto del esquema conserva nombres en español
select is(
  (select count(*)::int from pg_constraint c join pg_namespace n on n.oid = c.connamespace
    where n.nspname = 'public' and c.conname ~ '(titulo|descripcion|imagen|enlace|estado|usuario_id|nombre)')
  + (select count(*)::int from pg_indexes where schemaname = 'public'
    and indexname ~ '(titulo|descripcion|imagen|enlace|estado|usuario_id|nombre)'),
  0, 'restricciones e índices sin nombres en español');

select * from finish();
rollback;
