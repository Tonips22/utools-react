-- Reglas de seguridad (RLS + triggers). Se ejecuta con `pnpm db:test`.
-- Cada test crea sus propios datos y todo se deshace al final (rollback).
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- ── Datos ────────────────────────────────────────────────────────────
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'admin@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'alice@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'bob@test.local');
update public.profiles set is_admin = true where id = '11111111-1111-1111-1111-111111111111';

insert into public.categories (id, nombre, slug) values (9001, 'TestCat', 'test-cat');
insert into public.posts (id, titulo, enlace, estado, usuario_id) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Published', 'https://a.test', 'published', '22222222-2222-2222-2222-222222222222'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'Pending',   'https://b.test', 'pending',   '22222222-2222-2222-2222-222222222222');

-- Helper para actuar como un usuario autenticado
create function pg_temp.login(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- ── Anónimo ──────────────────────────────────────────────────────────
set local role anon;
select is((select count(*)::int from public.posts where titulo in ('Published','Pending')), 1,
  'anon solo ve posts publicados');
select throws_ok($$ insert into public.posts (titulo, enlace) values ('x', 'https://x.test') $$,
  '42501', null, 'anon no puede crear posts');

-- ── Usuario normal (alice) ───────────────────────────────────────────
reset role;
select pg_temp.login('22222222-2222-2222-2222-222222222222');
select is((select count(*)::int from public.posts where titulo in ('Published','Pending')), 2,
  'el autor ve también sus pendientes');

insert into public.posts (id, titulo, enlace, estado, usuario_id)
values ('aaaaaaaa-0000-0000-0000-000000000003', 'Sneaky', 'sneaky.test', 'published', '22222222-2222-2222-2222-222222222222');
reset role;
select is((select estado from public.posts where id = 'aaaaaaaa-0000-0000-0000-000000000003'), 'pending',
  'un usuario no puede autopublicarse');
select is((select enlace from public.posts where id = 'aaaaaaaa-0000-0000-0000-000000000003'), 'https://sneaky.test',
  'los enlaces sin protocolo reciben https://');

select pg_temp.login('22222222-2222-2222-2222-222222222222');
update public.posts set estado = 'published' where id = 'aaaaaaaa-0000-0000-0000-000000000002';
reset role;
select is((select estado from public.posts where id = 'aaaaaaaa-0000-0000-0000-000000000002'), 'pending',
  'editar un post propio no permite publicarlo');

select pg_temp.login('22222222-2222-2222-2222-222222222222');
update public.profiles set is_admin = true where id = '22222222-2222-2222-2222-222222222222';
reset role;
select is((select is_admin from public.profiles where id = '22222222-2222-2222-2222-222222222222'), false,
  'un usuario no puede hacerse admin');
select pg_temp.login('22222222-2222-2222-2222-222222222222');
select throws_ok($$ insert into public.categories (nombre, slug) values ('Hack', 'hack') $$,
  '42501', null, 'un usuario no puede crear categorías');

-- ── Otro usuario (bob) ───────────────────────────────────────────────
reset role;
select pg_temp.login('33333333-3333-3333-3333-333333333333');
update public.posts set titulo = 'Hacked' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
delete from public.posts where id = 'aaaaaaaa-0000-0000-0000-000000000001';
reset role;
select is((select titulo from public.posts where id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'Published',
  'nadie puede editar ni borrar posts ajenos');
select pg_temp.login('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.posts where titulo = 'Pending'), 0,
  'nadie ve los pendientes ajenos');

-- ── Admin ────────────────────────────────────────────────────────────
reset role;
select pg_temp.login('11111111-1111-1111-1111-111111111111');
select is((select count(*)::int from public.posts where titulo = 'Pending'), 1,
  'el admin ve los pendientes');
update public.posts set estado = 'published' where id = 'aaaaaaaa-0000-0000-0000-000000000002';
reset role;
select is((select estado from public.posts where id = 'aaaaaaaa-0000-0000-0000-000000000002'), 'published',
  'el admin puede publicar');

select * from finish();
rollback;
