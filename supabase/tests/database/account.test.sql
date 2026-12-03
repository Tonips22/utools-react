-- Fase 5: favoritos (RLS) y borrado de cuenta. Se ejecuta con `pnpm db:test`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

-- ── Datos ────────────────────────────────────────────────────────────
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'admin@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'alice@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'bob@test.local');
update public.profiles set is_admin = true where id = '11111111-1111-1111-1111-111111111111';

insert into public.categories (id, nombre, slug) values (9001, 'TestCat', 'test-cat');
insert into public.posts (id, titulo, enlace, estado, usuario_id) values
  ('cccccccc-0000-0000-0000-000000000001', 'Alice published', 'https://alice-pub.test', 'published', '22222222-2222-2222-2222-222222222222'),
  ('cccccccc-0000-0000-0000-000000000002', 'Alice pending',   'https://alice-pen.test', 'pending',   '22222222-2222-2222-2222-222222222222'),
  ('cccccccc-0000-0000-0000-000000000003', 'Bob published',   'https://bob-pub.test',   'published', '33333333-3333-3333-3333-333333333333');
insert into public.post_categories (post_id, category_id) values
  ('cccccccc-0000-0000-0000-000000000001', 9001),
  ('cccccccc-0000-0000-0000-000000000003', 9001);
insert into public.bookmarks (user_id, post_id) values
  ('33333333-3333-3333-3333-333333333333', 'cccccccc-0000-0000-0000-000000000001'),  -- Bob guarda un post de Alice
  ('22222222-2222-2222-2222-222222222222', 'cccccccc-0000-0000-0000-000000000003');  -- Alice guarda uno de Bob

create function pg_temp.login(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- ── Favoritos: cada uno solo los suyos ───────────────────────────────
select pg_temp.login('22222222-2222-2222-2222-222222222222');
select is((select count(*)::int from public.bookmarks), 1, 'un usuario solo ve sus favoritos');
select lives_ok($$ insert into public.bookmarks (post_id) values ('cccccccc-0000-0000-0000-000000000002') $$,
  'un usuario puede guardar un favorito (user_id por defecto = él)');
select throws_ok(
  $$ insert into public.bookmarks (user_id, post_id) values ('33333333-3333-3333-3333-333333333333', 'cccccccc-0000-0000-0000-000000000002') $$,
  '42501', null, 'no puede crear favoritos de otro');
delete from public.bookmarks where user_id = '33333333-3333-3333-3333-333333333333';
reset role;
select is((select count(*)::int from public.bookmarks where user_id = '33333333-3333-3333-3333-333333333333'), 1,
  'no puede borrar favoritos de otro');

set local role anon;
select throws_ok($$ select count(*) from public.bookmarks $$, '42501', null, 'anon no puede leer favoritos');
reset role;

-- ── Borrar la cuenta ─────────────────────────────────────────────────
set local role anon;
select throws_ok($$ select public.delete_my_account() $$, '42501', null, 'anon no puede ejecutar delete_my_account');
reset role;

select pg_temp.login('11111111-1111-1111-1111-111111111111');
select throws_ok($$ select public.delete_my_account() $$, '42501', null, 'el admin no puede borrar su cuenta');
reset role;
select is((select count(*)::int from auth.users where id = '11111111-1111-1111-1111-111111111111'), 1, 'el admin sigue existiendo');

select pg_temp.login('22222222-2222-2222-2222-222222222222');
select lives_ok($$ select public.delete_my_account() $$, 'un usuario puede borrar su cuenta');
reset role;
select is((select count(*)::int from auth.users where id = '22222222-2222-2222-2222-222222222222'), 0, 'el usuario ya no existe');
select is((select count(*)::int from public.posts where usuario_id = '22222222-2222-2222-2222-222222222222'), 0,
  'sus posts (también los publicados) se borran');
select is((select count(*)::int from public.bookmarks
           where user_id = '22222222-2222-2222-2222-222222222222' or post_id = 'cccccccc-0000-0000-0000-000000000001'), 0,
  'sus favoritos y los favoritos de otros a sus posts se borran');
select is((select count(*)::int from public.posts where id = 'cccccccc-0000-0000-0000-000000000003'), 1,
  'los posts de otros usuarios no se tocan');

select * from finish();
rollback;
