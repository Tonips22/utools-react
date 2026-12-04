-- Reglas de seguridad (RLS + triggers). Se ejecuta con `pnpm db:test`.
-- Cada test crea sus propios datos y todo se deshace al final (rollback).
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

-- ── Datos ────────────────────────────────────────────────────────────
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'admin@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'alice@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'bob@test.local');
update public.profiles set is_admin = true where id = '11111111-1111-1111-1111-111111111111';

insert into public.categories (id, name, slug) values (9001, 'TestCat', 'test-cat');
insert into public.posts (id, title, url, status, user_id) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Published', 'https://a.test', 'published', '22222222-2222-2222-2222-222222222222'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'Pending',   'https://b.test', 'pending',   '22222222-2222-2222-2222-222222222222');

-- Helper para actuar como un usuario autenticado
-- El bucket lo crea el servicio de Storage (supabase start); en CI solo arranca la BD.
insert into storage.buckets (id, name, public) values ('post-images', 'post-images', true) on conflict (id) do nothing;
create function pg_temp.login(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- ── Anónimo ──────────────────────────────────────────────────────────
set local role anon;
select is((select count(*)::int from public.posts where title in ('Published','Pending')), 1,
  'anon solo ve posts publicados');
select throws_ok($$ insert into public.posts (title, url) values ('x', 'https://x.test') $$,
  '42501', null, 'anon no puede crear posts');

-- ── Usuario normal (alice) ───────────────────────────────────────────
reset role;
select pg_temp.login('22222222-2222-2222-2222-222222222222');
select is((select count(*)::int from public.posts where title in ('Published','Pending')), 2,
  'el autor ve también sus pendientes');

insert into public.posts (id, title, url, status, user_id)
values ('aaaaaaaa-0000-0000-0000-000000000003', 'Sneaky', 'sneaky.test', 'published', '22222222-2222-2222-2222-222222222222');
reset role;
select is((select status from public.posts where id = 'aaaaaaaa-0000-0000-0000-000000000003'), 'pending',
  'un usuario no puede autopublicarse');
select is((select url from public.posts where id = 'aaaaaaaa-0000-0000-0000-000000000003'), 'https://sneaky.test',
  'los enlaces sin protocolo reciben https://');

select pg_temp.login('22222222-2222-2222-2222-222222222222');
update public.posts set status = 'published' where id = 'aaaaaaaa-0000-0000-0000-000000000002';
reset role;
select is((select status from public.posts where id = 'aaaaaaaa-0000-0000-0000-000000000002'), 'pending',
  'editar un post propio no permite publicarlo');

select pg_temp.login('22222222-2222-2222-2222-222222222222');
select throws_ok($$ update public.profiles set is_admin = true where id = '22222222-2222-2222-2222-222222222222' $$,
  '42501', null, 'el cliente no puede modificar perfiles');
reset role;
select is((select is_admin from public.profiles where id = '22222222-2222-2222-2222-222222222222'), false,
  'un usuario no puede hacerse admin');
select pg_temp.login('22222222-2222-2222-2222-222222222222');
select throws_ok($$ insert into public.categories (name, slug) values ('Hack', 'hack') $$,
  '42501', null, 'un usuario no puede crear categorías');

-- ── Otro usuario (bob) ───────────────────────────────────────────────
reset role;
select pg_temp.login('33333333-3333-3333-3333-333333333333');
update public.posts set title = 'Hacked' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
delete from public.posts where id = 'aaaaaaaa-0000-0000-0000-000000000001';
reset role;
select is((select title from public.posts where id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'Published',
  'nadie puede editar ni borrar posts ajenos');
select pg_temp.login('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.posts where title = 'Pending'), 0,
  'nadie ve los pendientes ajenos');

-- ── Admin ────────────────────────────────────────────────────────────
reset role;
select pg_temp.login('11111111-1111-1111-1111-111111111111');
select is((select count(*)::int from public.posts where title = 'Pending'), 1,
  'el admin ve los pendientes');
update public.posts set status = 'published' where id = 'aaaaaaaa-0000-0000-0000-000000000002';
reset role;
select is((select status from public.posts where id = 'aaaaaaaa-0000-0000-0000-000000000002'), 'published',
  'el admin puede publicar');

-- ── Revisión de seguridad (Fase 7) ───────────────────────────────────
-- Todas las funciones "security definer" del esquema público fijan search_path
select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')),
  null, 'todas las security definer fijan search_path');
-- anon solo ejecuta lo pensado para él
select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')
      and p.proname not in ('register_click', 'is_admin')),
  null, 'anon no ejecuta funciones privilegiadas salvo register_click e is_admin');
-- anon no escribe en ninguna tabla
select is(
  (select array_agg(c.relname::text order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and (has_table_privilege('anon', c.oid, 'insert') or has_table_privilege('anon', c.oid, 'update')
        or has_table_privilege('anon', c.oid, 'delete') or has_table_privilege('anon', c.oid, 'truncate'))),
  null, 'anon no tiene permisos de escritura en ninguna tabla');

-- Perfiles: el cliente solo lee el suyo
select pg_temp.login('22222222-2222-2222-2222-222222222222');
select is((select count(*)::int from public.profiles), 1, 'un usuario solo ve su perfil');
select throws_ok($$ insert into public.profiles (id) values ('44444444-4444-4444-4444-444444444444') $$,
  '42501', null, 'el cliente no puede crear perfiles');
select throws_ok($$ delete from public.profiles where id = '22222222-2222-2222-2222-222222222222' $$,
  '42501', null, 'el cliente no puede borrar perfiles');
-- Storage: solo en su carpeta
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('post-images', '33333333-3333-3333-3333-333333333333/x.webp') $$,
  '42501', null, 'no puede subir a la carpeta de otro usuario');
reset role;

select * from finish();
rollback;
