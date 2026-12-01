-- =====================================================================
-- Fase 1 · Modelo de datos v2 (expand)
-- Aditiva y compatible con el frontend actual: no renombra ni borra
-- columnas (eso va en la Fase 7). Ver docs/PLAN-REDISENO.md.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Limpieza: funciones de perfil duplicadas (solo se usa
--    handle_auth_user_insert, vía el trigger de auth.users)
-- ---------------------------------------------------------------------
drop function if exists public.auto_create_profiles();
drop function if exists public.handle_new_user();

-- ---------------------------------------------------------------------
-- 2. Permisos mínimos. RLS ya filtra, pero anon no necesita escribir
--    y nadie necesita TRUNCATE/TRIGGER/REFERENCES.
-- ---------------------------------------------------------------------
revoke all on public.posts, public.post_categories, public.categories, public.profiles from anon, authenticated;
grant select on public.posts, public.post_categories, public.categories to anon;
grant select, insert, update, delete on public.posts, public.post_categories, public.categories, public.profiles to authenticated;
revoke all on sequence public.categories_id_seq from anon;
grant usage, select on sequence public.categories_id_seq to authenticated;

alter default privileges for role postgres in schema public revoke truncate, trigger, references on tables from anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Limpieza de datos
-- ---------------------------------------------------------------------
update public.posts set titulo = btrim(titulo) where titulo <> btrim(titulo);
update public.posts set titulo = 'Haikei' where titulo = 'Kaikei' and enlace like 'https://haikei.app%';
update public.posts set enlace = 'https://www.flaticon.com/uicons' where titulo = 'Uicons' and enlace = 'https://heroicons.com/';

-- ---------------------------------------------------------------------
-- 4. Estados: el frontend usa 'rejected' (la BD tenía 'refused')
-- ---------------------------------------------------------------------
alter table public.posts drop constraint posts_estado_check;
update public.posts set estado = 'rejected' where estado = 'refused';
update public.posts set estado = 'pending' where estado is null;
alter table public.posts
  alter column estado set not null,
  add constraint posts_estado_check check (estado in ('pending', 'published', 'rejected'));

-- ---------------------------------------------------------------------
-- 5. Posts: columnas nuevas
-- ---------------------------------------------------------------------
-- Clave de URL para detectar duplicados: sin protocolo, sin www,
-- sin fragmento ni barra final, en minúsculas.
create or replace function public.url_key(url text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(
    regexp_replace(
      regexp_replace(
        regexp_replace(btrim(url), '^https?://(www\.)?', '', 'i'),
        '#.*$', ''),
      '/+$', '')
  );
$$;

alter table public.posts
  alter column created_at type timestamptz using created_at at time zone 'UTC',
  alter column created_at set not null,
  add column updated_at       timestamptz not null default now(),
  add column published_at     timestamptz,
  add column reviewed_at      timestamptz,
  add column reviewed_by      uuid references auth.users (id) on delete set null,
  add column rejection_reason text,
  add column click_count      integer not null default 0,
  add column featured         boolean not null default false,
  add column favicon          text,
  add column thumbnail        text,
  add column url_key          text generated always as (public.url_key(enlace)) stored;

update public.posts set published_at = created_at where estado = 'published';
update public.posts set updated_at = created_at;

alter table public.posts
  add constraint posts_titulo_length check (char_length(btrim(titulo)) between 1 and 80),
  add constraint posts_descripcion_length check (descripcion is null or char_length(descripcion) <= 300),
  add constraint posts_rejection_reason_length check (rejection_reason is null or char_length(rejection_reason) <= 500),
  add constraint posts_click_count_positive check (click_count >= 0);

alter table public.posts validate constraint posts_enlace_http;

create unique index posts_url_key_unique on public.posts (url_key);
create index posts_estado_idx on public.posts (estado);
create index posts_usuario_id_idx on public.posts (usuario_id);
create index post_categories_category_id_idx on public.post_categories (category_id);

-- ---------------------------------------------------------------------
-- 6. Categorías: slug, icono, descripción y orden. Lista definitiva.
-- ---------------------------------------------------------------------
alter table public.categories
  add column slug        text,
  add column icon        text,
  add column description text,
  add column sort_order  integer not null default 0;

-- Hosting + Deployment → "Hosting & Deploy" (id 4); Deployment (6) desaparece
insert into public.post_categories (post_id, category_id)
  select post_id, 4 from public.post_categories where category_id = 6
  on conflict do nothing;
delete from public.categories where id = 6;

-- Nombres temporales para poder intercambiar nombres sin chocar con el UNIQUE
update public.categories set nombre = nombre || ' (old)';

insert into public.categories (id, nombre, slug, icon, color, sort_order, description) values
  (16, 'AI', 'ai', 'sparkles', '#a855f7cc', 1, 'AI tools, agent skills, MCP servers and prompts'),
  (7, 'Components', 'components', 'layout-grid', '#f59e0bcc', 2, 'UI kits and copy-paste components'),
  (17, 'Libraries', 'libraries', 'package', '#22c55ecc', 3, 'JavaScript libraries and frameworks'),
  (14, 'Animations', 'animations', 'wand-sparkles', '#ef4444cc', 4, 'Animation libraries and tools'),
  (11, 'Icons', 'icons', 'shapes', '#14b8a6cc', 5, 'Icon sets and SVG resources'),
  (10, 'Typography', 'typography', 'type', '#eab308cc', 6, 'Fonts and typography tools'),
  (8, 'Colors', 'colors', 'palette', '#34d399cc', 7, 'Palettes and color tools'),
  (1, 'Images', 'images', 'image', '#334155cc', 8, 'Stock photos, illustrations and image tools'),
  (2, 'Videos', 'videos', 'clapperboard', '#374151cc', 9, 'Stock video and video tools'),
  (12, 'Mockups', 'mockups', 'smartphone', '#fda4a4cc', 10, 'Mockups and presentation templates'),
  (3, 'Convert & Optimize', 'convert-optimize', 'gauge', '#4d7c0fcc', 11, 'Compress and convert images, video and files'),
  (5, 'Design', 'design', 'pen-tool', '#0ea5eccc', 12, 'Design tools and CSS generators'),
  (18, 'Inspiration', 'inspiration', 'lightbulb', '#f97316cc', 13, 'Galleries, templates and layouts'),
  (19, 'Dev Tools', 'dev-tools', 'wrench', '#64748bcc', 14, 'Developer utilities and helpers'),
  (13, 'APIs & Services', 'apis-services', 'plug', '#d946efcc', 15, 'Public APIs and third-party services'),
  (4, 'Hosting & Deploy', 'hosting-deploy', 'rocket', '#8b5cf6cc', 16, 'Hosting, deployment and infrastructure'),
  (15, 'Learning', 'learning', 'graduation-cap', '#06b6d4cc', 17, 'Courses, docs and tutorials')
on conflict (id) do update set
  nombre = excluded.nombre,
  slug = excluded.slug,
  icon = excluded.icon,
  color = excluded.color,
  sort_order = excluded.sort_order,
  description = excluded.description;

delete from public.categories where slug is null;  -- cualquier categoría que no esté en la lista
select setval('public.categories_id_seq', (select max(id) from public.categories));

alter table public.categories
  alter column slug set not null,
  add constraint categories_slug_key unique (slug),
  add constraint categories_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- ---------------------------------------------------------------------
-- 7. Recategorización de los posts publicados (máx. 3 categorías).
--    Revisada en docs/RECATEGORIZACION.md. Solo afecta a posts existentes.
-- ---------------------------------------------------------------------
create temporary table recat (post_id uuid, slug text);
insert into recat (post_id, slug) values
  ('f2ea035c-0149-48d8-92af-2f66d95d5984', 'dev-tools'),
  ('f2ea035c-0149-48d8-92af-2f66d95d5984', 'images'),
  ('f2ea035c-0149-48d8-92af-2f66d95d5984', 'colors'),
  ('f879f721-86f3-42d6-ad55-5d2f02a36d17', 'components'),
  ('f879f721-86f3-42d6-ad55-5d2f02a36d17', 'animations'),
  ('ef6db2b6-70bd-497f-bd96-9b75d6a1a798', 'libraries'),
  ('91a5f83f-c55c-484a-aab7-78f9bc17e610', 'components'),
  ('91a5f83f-c55c-484a-aab7-78f9bc17e610', 'animations'),
  ('7d1988bb-da98-42e0-a71e-6433251ff51d', 'icons'),
  ('7d1988bb-da98-42e0-a71e-6433251ff51d', 'animations'),
  ('3bda7950-3adb-497a-98c1-801feb1e006c', 'icons'),
  ('3bda7950-3adb-497a-98c1-801feb1e006c', 'animations'),
  ('84125fb6-f606-4aee-850b-816556c8a330', 'animations'),
  ('84125fb6-f606-4aee-850b-816556c8a330', 'libraries'),
  ('2e800611-aa08-4188-8808-dd0217ea3c95', 'animations'),
  ('f19a84b6-e5bd-4607-b7e4-ca9e595e4c71', 'apis-services'),
  ('f19a84b6-e5bd-4607-b7e4-ca9e595e4c71', 'libraries'),
  ('a57266ba-ee4b-48e6-99b0-fd8e1a7161da', 'learning'),
  ('1a916d14-b68f-42a1-8588-188d2ec6a0ef', 'components'),
  ('125d7e06-d7f0-4221-8383-6fd4c8e0387a', 'typography'),
  ('04bbdc9a-3281-4c06-b425-c35b6a94f1bb', 'animations'),
  ('04bbdc9a-3281-4c06-b425-c35b6a94f1bb', 'libraries'),
  ('c1d8dffb-3360-4bcb-b5b3-9fff331f690a', 'libraries'),
  ('562ff8bd-e3e0-466b-96df-916dbbaef536', 'libraries'),
  ('1253894a-842f-466d-b722-b2794304137a', 'components'),
  ('1253894a-842f-466d-b722-b2794304137a', 'libraries'),
  ('273e6249-3a04-4ec1-9529-cb0a601e4e4a', 'components'),
  ('273e6249-3a04-4ec1-9529-cb0a601e4e4a', 'animations'),
  ('53ca7071-1322-4042-ab14-710e327d4fa7', 'icons'),
  ('15f409d0-1a7b-4f5d-a274-56d5fe642483', 'dev-tools'),
  ('f513efbe-86af-44c4-84f0-10acf6b6c921', 'components'),
  ('528ae6e8-294a-4da6-b7f6-54bf5dd123ed', 'components'),
  ('528ae6e8-294a-4da6-b7f6-54bf5dd123ed', 'animations'),
  ('a41edd93-2545-4377-8f0c-d5a18c33a854', 'libraries'),
  ('a41edd93-2545-4377-8f0c-d5a18c33a854', 'animations'),
  ('e02a70aa-c4f3-4b9b-ac7e-62733071951c', 'images'),
  ('e02a70aa-c4f3-4b9b-ac7e-62733071951c', 'videos'),
  ('e02a70aa-c4f3-4b9b-ac7e-62733071951c', 'mockups'),
  ('f9e40761-84a4-455f-b425-0e17e5f35c61', 'colors'),
  ('72367187-df7e-4ac8-b6e8-8bc43333ae37', 'images'),
  ('36d11c03-8f6a-42a3-a4b4-b336d91a80cf', 'design'),
  ('36d11c03-8f6a-42a3-a4b4-b336d91a80cf', 'images'),
  ('36d11c03-8f6a-42a3-a4b4-b336d91a80cf', 'videos'),
  ('3fb1bb97-5910-4894-9c24-6360a1086a0b', 'mockups'),
  ('edaadaf9-e754-49a9-a84a-20bf6317acfd', 'dev-tools'),
  ('1789cab2-498c-4c23-a97f-5d5c15d8bf35', 'design'),
  ('b3db15e8-03ef-4357-9ecb-b64e05981d60', 'components'),
  ('b3db15e8-03ef-4357-9ecb-b64e05981d60', 'animations'),
  ('2369c66c-98bc-4bdd-bcc7-c2790d8abdfb', 'icons'),
  ('34c0ac4c-1347-458f-b9b5-31190aa2df9c', 'components'),
  ('34c0ac4c-1347-458f-b9b5-31190aa2df9c', 'animations'),
  ('77d57036-e188-4857-93da-0abcfe350960', 'typography'),
  ('aa64ba3e-bd90-43d1-bb7c-30177d85a542', 'hosting-deploy'),
  ('f691af62-35f1-435d-aa31-e40b6c999a9d', 'libraries'),
  ('e73614c0-411a-43b4-988f-a4e814034535', 'learning'),
  ('e06a0874-26b1-491d-a9fe-d57bf19a92a7', 'design'),
  ('9743f1fe-658d-461b-a7d8-35addcedd7aa', 'design'),
  ('6643cf4a-e06d-46bd-b0ae-1b3c1a60b21c', 'components'),
  ('6643cf4a-e06d-46bd-b0ae-1b3c1a60b21c', 'icons'),
  ('622373f3-00d6-44e1-b6dd-94c484223706', 'icons'),
  ('7c6e9abd-4fbf-444e-ad4f-b2fc1680035a', 'typography'),
  ('dad81f64-834a-40f9-8fc7-bad054a647a3', 'typography'),
  ('7735e016-f488-4fff-85da-607519226408', 'typography'),
  ('930a8546-301b-4f4b-997c-d30068993091', 'design'),
  ('930a8546-301b-4f4b-997c-d30068993091', 'mockups'),
  ('1b81e454-e8b7-43c8-94a3-10809a7e0d64', 'typography'),
  ('a100d1ae-be16-47b5-9192-28f8e6d2c381', 'learning'),
  ('226415e2-f37e-495b-90e2-865118f7ec20', 'convert-optimize'),
  ('cd613c14-5cb7-4c6b-8b2b-32c527283f81', 'typography'),
  ('3ca0dfd0-631a-47d4-a82d-254fd6375290', 'design'),
  ('60f6495c-34c5-494e-88c0-3201742af8af', 'inspiration'),
  ('232d4687-69f1-400a-9f07-db9f91fb5c4f', 'typography'),
  ('232d4687-69f1-400a-9f07-db9f91fb5c4f', 'icons'),
  ('a1537c81-dd26-47e3-ab8d-419cddcea306', 'typography'),
  ('a1537c81-dd26-47e3-ab8d-419cddcea306', 'dev-tools'),
  ('1a8090c4-9429-4011-a239-acd2d9f3acfa', 'animations'),
  ('1a8090c4-9429-4011-a239-acd2d9f3acfa', 'libraries'),
  ('0b961d19-9f4f-4cc1-92ae-b92630eeac96', 'icons'),
  ('11cd66c2-486f-479e-91a9-ea662a90839d', 'hosting-deploy'),
  ('8153cf01-cbf2-4ad2-8b9d-53ba916a484e', 'components'),
  ('2f7b9e69-3d11-473c-b3b5-dfae59aa3233', 'components'),
  ('6376e3e6-ada8-4c7f-b95a-54efcfb57030', 'inspiration'),
  ('4c1d5463-4cc9-45b0-9779-373478cc8b29', 'apis-services'),
  ('1d4be848-ffe2-4e5f-9b9a-9b0f56e2557a', 'icons'),
  ('76c70a65-6814-4f29-a343-ab638658e415', 'icons'),
  ('acd536a7-ccd6-4baa-9047-9d935dad7ef5', 'convert-optimize'),
  ('acd536a7-ccd6-4baa-9047-9d935dad7ef5', 'images'),
  ('0cef749b-384a-4424-a4bc-9833ef127637', 'components'),
  ('42fe4ce0-1657-4abb-a657-1a8800985551', 'apis-services'),
  ('9581bd1b-7b2b-496f-8b21-f8302121b55c', 'apis-services'),
  ('9581bd1b-7b2b-496f-8b21-f8302121b55c', 'hosting-deploy'),
  ('9581bd1b-7b2b-496f-8b21-f8302121b55c', 'dev-tools'),
  ('95eae64f-11b5-4fac-b740-9a5a4a5308e7', 'apis-services'),
  ('95eae64f-11b5-4fac-b740-9a5a4a5308e7', 'dev-tools'),
  ('55af5929-c565-4fcb-bc64-01e4d6b754da', 'images'),
  ('55af5929-c565-4fcb-bc64-01e4d6b754da', 'design'),
  ('d56c23f6-ad1f-4109-9ea3-9592eeb71c5d', 'components'),
  ('d56c23f6-ad1f-4109-9ea3-9592eeb71c5d', 'animations'),
  ('7153ff10-6464-43f6-a8f2-eacdc4d8f072', 'inspiration'),
  ('06fb0352-13d9-4fc7-b8ab-4cd268e9bb8b', 'libraries'),
  ('06fb0352-13d9-4fc7-b8ab-4cd268e9bb8b', 'animations'),
  ('ec95fb36-f79b-4194-a769-195513fb52c1', 'libraries'),
  ('258207a0-0625-46cc-97c1-2f12e76b6ddb', 'components'),
  ('258207a0-0625-46cc-97c1-2f12e76b6ddb', 'animations'),
  ('94116445-2de2-4e1b-8c7b-e2b7b6e7a1fd', 'mockups'),
  ('94116445-2de2-4e1b-8c7b-e2b7b6e7a1fd', 'design'),
  ('8d0ad9ac-b259-44e7-ace4-b6af5ff2580b', 'icons'),
  ('afd86ad6-5643-47fd-9b88-7856de066716', 'icons'),
  ('afd86ad6-5643-47fd-9b88-7856de066716', 'animations'),
  ('a473df61-a36f-4099-847d-4979884e1237', 'icons'),
  ('a473df61-a36f-4099-847d-4979884e1237', 'animations'),
  ('582f0cdf-dc3b-4068-a9dc-01f10f87d0ee', 'components'),
  ('582f0cdf-dc3b-4068-a9dc-01f10f87d0ee', 'animations'),
  ('d9c954bf-9332-4c69-b9b6-525d40c82727', 'images'),
  ('d9c954bf-9332-4c69-b9b6-525d40c82727', 'design'),
  ('3ae9a632-6491-4e95-ad40-78b5c2db561b', 'components'),
  ('39b4bdf1-6aab-420f-96a8-328585b560b5', 'images'),
  ('39b4bdf1-6aab-420f-96a8-328585b560b5', 'videos'),
  ('7cc11ed6-d6dc-477b-843a-56bd0c6d192a', 'learning'),
  ('916b0375-0f1e-4373-8067-ad81cb59c5e2', 'components'),
  ('916b0375-0f1e-4373-8067-ad81cb59c5e2', 'animations'),
  ('da73deb4-8698-4a07-b772-3c6f606ad257', 'mockups'),
  ('f03dbcc5-8709-4b62-a13d-eb923880b3b2', 'hosting-deploy'),
  ('8f3283d0-157f-4a59-aa96-a9b4e616addc', 'icons'),
  ('df0e2c96-d181-401d-8117-06b6772428c7', 'dev-tools'),
  ('df0e2c96-d181-401d-8117-06b6772428c7', 'images'),
  ('bcec11fe-6971-4b24-8e53-53d20e923ec5', 'videos'),
  ('bcec11fe-6971-4b24-8e53-53d20e923ec5', 'mockups'),
  ('31298515-7b9c-4cf7-8b33-d7be1ec74398', 'design'),
  ('83f6a5d2-9784-40c8-b060-e0ebd7e3023f', 'libraries'),
  ('b6a7e628-26f7-4e44-905f-4c1dff799357', 'design'),
  ('b6a7e628-26f7-4e44-905f-4c1dff799357', 'ai'),
  ('ad712e26-630c-48f4-af75-2095c7468abb', 'design'),
  ('962ace87-d6b3-47ac-a2f3-d3c8c562186e', 'images'),
  ('962ace87-d6b3-47ac-a2f3-d3c8c562186e', 'videos'),
  ('938311ca-e454-4818-8a1a-76a5138ffdaf', 'components'),
  ('3b245c09-2f5e-4710-9729-f58f11cf6320', 'icons'),
  ('90924f57-4c09-4503-b7c3-2be3a4e88fce', 'images'),
  ('90924f57-4c09-4503-b7c3-2be3a4e88fce', 'design'),
  ('871af192-46ec-444a-bbcf-d5a0bb3ab090', 'libraries'),
  ('871af192-46ec-444a-bbcf-d5a0bb3ab090', 'images'),
  ('60c96eb0-0d7c-4975-8dbb-89b4275d41ae', 'components'),
  ('1586357b-f800-4e52-ae1f-39d65150ae24', 'mockups'),
  ('1586357b-f800-4e52-ae1f-39d65150ae24', 'images'),
  ('dbb4189e-825d-4bf5-b196-cdc6a454c19a', 'icons'),
  ('73da5bbb-4334-401b-a9da-abee4b5de272', 'images'),
  ('73da5bbb-4334-401b-a9da-abee4b5de272', 'design'),
  ('c2fc54b6-7833-4723-8f42-69f18ede7629', 'mockups'),
  ('c2fc54b6-7833-4723-8f42-69f18ede7629', 'videos'),
  ('a73ac09a-81c3-44ef-8d3d-a00a53dc2344', 'colors'),
  ('a73ac09a-81c3-44ef-8d3d-a00a53dc2344', 'libraries'),
  ('5ec23a95-fb5e-4d61-9503-9e568d7a6ae0', 'dev-tools'),
  ('5ec23a95-fb5e-4d61-9503-9e568d7a6ae0', 'apis-services'),
  ('0d73de87-94ee-48d7-a3a9-eb8c84639ed6', 'mockups'),
  ('0d73de87-94ee-48d7-a3a9-eb8c84639ed6', 'images'),
  ('782d65e5-b56a-4c8a-90f9-04a3068716f7', 'mockups'),
  ('782d65e5-b56a-4c8a-90f9-04a3068716f7', 'design'),
  ('b9ccbcff-6c6a-458f-931b-b110a75142d4', 'apis-services'),
  ('08448522-a699-4362-85c6-66fd40b5a921', 'images'),
  ('bf974066-d1f2-48dd-bfda-5299e3371662', 'hosting-deploy'),
  ('1d7b3104-99a5-41c6-a709-0fd0b2c2c599', 'components'),
  ('16202267-5082-4760-b78e-8ace49640780', 'icons'),
  ('18b8673c-8d24-4f5d-a2f3-a2ff407017f4', 'libraries'),
  ('d9e7b4e1-32d9-41dd-9ee7-bfbc1ed29a91', 'components'),
  ('d9e7b4e1-32d9-41dd-9ee7-bfbc1ed29a91', 'animations'),
  ('ce723a2a-f7f7-4a80-a6f9-689819cb5ad9', 'dev-tools'),
  ('6fe8f5d6-6b2e-44e0-b333-fe7ac9d00919', 'images'),
  ('6fe8f5d6-6b2e-44e0-b333-fe7ac9d00919', 'dev-tools'),
  ('c4371399-3096-4522-b8dc-d22ae9e028b2', 'colors'),
  ('c4371399-3096-4522-b8dc-d22ae9e028b2', 'design'),
  ('592b1619-a993-45d8-b0f9-657268281be6', 'animations'),
  ('592b1619-a993-45d8-b0f9-657268281be6', 'libraries'),
  ('206ad2bd-81a0-4192-ab8f-e474b19d40da', 'icons'),
  ('18760b09-3985-486a-b53b-71c90274165b', 'apis-services'),
  ('aa18ed6c-5a96-4ddf-aa50-0681556d03ad', 'design'),
  ('aa18ed6c-5a96-4ddf-aa50-0681556d03ad', 'ai'),
  ('8c24cbe1-3fcf-41ff-bfa7-f029b49e0a08', 'components'),
  ('ca4fc458-eb39-4d81-946b-35489cc164a5', 'ai'),
  ('ca4fc458-eb39-4d81-946b-35489cc164a5', 'libraries'),
  ('83810a40-8815-46bb-b6d1-64bd676e0b87', 'components'),
  ('3290ecbe-bf34-490d-a538-eb6f38277d2e', 'design'),
  ('3290ecbe-bf34-490d-a538-eb6f38277d2e', 'images'),
  ('5670cf96-b77d-4ce7-973c-eff522f2fe00', 'mockups'),
  ('ac45f035-1616-4ced-947e-c33a0aceef47', 'components'),
  ('ac45f035-1616-4ced-947e-c33a0aceef47', 'animations'),
  ('188fabb4-50fe-4660-a7f2-29ef735f2177', 'libraries'),
  ('188fabb4-50fe-4660-a7f2-29ef735f2177', 'animations'),
  ('e02622c8-a7b9-4c0e-8e61-611220f03a1c', 'libraries'),
  ('363cef57-770c-429c-a13a-14fe409bf62d', 'components'),
  ('363cef57-770c-429c-a13a-14fe409bf62d', 'animations'),
  ('048704e2-fab4-4c6c-9fea-08c2c5d02f0a', 'libraries'),
  ('048704e2-fab4-4c6c-9fea-08c2c5d02f0a', 'animations'),
  ('07f65790-f48e-4c38-b95c-c79ab0dcd766', 'convert-optimize'),
  ('d731d023-963a-4b70-9709-a8ac79613645', 'convert-optimize'),
  ('ebdaa4df-076d-4c00-a049-9f394105d846', 'convert-optimize'),
  ('693d9865-7fa3-4672-95e6-65c67d4c61a9', 'animations'),
  ('693d9865-7fa3-4672-95e6-65c67d4c61a9', 'design'),
  ('f39f3b53-5d00-4f66-b6b4-5c3170124f62', 'icons'),
  ('7d114331-f4a1-471a-b5ef-2abd066aed4e', 'convert-optimize'),
  ('bcf8eb05-4e75-4ca9-a901-490abfcb245e', 'libraries'),
  ('e88b3f8a-4744-4377-85a9-6a0bc53dfc20', 'libraries'),
  ('002244ec-4ed5-41a8-85e0-64e8770d1a34', 'libraries'),
  ('79796868-bdaf-4ffa-a566-1cacb1c24ffe', 'components'),
  ('88bae580-3ea9-42ff-85ca-8e82a5c34fea', 'animations'),
  ('88bae580-3ea9-42ff-85ca-8e82a5c34fea', 'libraries'),
  ('202f0b32-a821-448a-9118-07bf4ecb92a7', 'typography'),
  ('202f0b32-a821-448a-9118-07bf4ecb92a7', 'animations'),
  ('4992ba2a-43c5-4c8c-b838-83aed35cdbed', 'components'),
  ('4992ba2a-43c5-4c8c-b838-83aed35cdbed', 'animations'),
  ('b26a0ee3-dbda-481a-bbd8-ab285750b932', 'components'),
  ('b26a0ee3-dbda-481a-bbd8-ab285750b932', 'animations'),
  ('2093ba26-f7bf-4196-ad15-1e8cc7f2a8da', 'libraries'),
  ('aa5fecd7-78c7-4481-90a2-15e2cb3b415e', 'components'),
  ('f264afaa-f60d-41cc-b4f3-9b01cfb41545', 'libraries'),
  ('f264afaa-f60d-41cc-b4f3-9b01cfb41545', 'animations'),
  ('59481869-363c-48dc-a814-a7006dd2ffb1', 'icons'),
  ('b426fa58-1cb8-4279-b1a3-e3d6d31fba5d', 'components'),
  ('25d772e7-6de4-496a-b5fa-8e08dc5336e3', 'typography'),
  ('9514dc9b-a372-4c9b-82e6-bd33e53234dc', 'images'),
  ('d7bd7df5-7ef1-4750-968b-282de4a714bc', 'images'),
  ('4c67f52d-79e6-4b5a-816c-a1033c5adbae', 'components'),
  ('c0fe50e5-9f63-4814-9b22-6548eaff5b0b', 'hosting-deploy'),
  ('86986267-9cb4-462b-bd01-f382f27160f0', 'convert-optimize'),
  ('2bfe5061-747e-49f1-9a2b-3c43d41f78f6', 'dev-tools'),
  ('fbc2636c-dcde-4c05-b1bb-6850d1ab5fe4', 'learning'),
  ('dc123b46-4c6d-4242-8899-ff07ebf8aca8', 'mockups');

delete from public.post_categories pc
  using (select distinct post_id from recat) r
  where pc.post_id = r.post_id;

insert into public.post_categories (post_id, category_id)
  select r.post_id, c.id
  from recat r
  join public.posts p on p.id = r.post_id
  join public.categories c on c.slug = r.slug;

drop table recat;

-- Máximo 3 categorías por post
create or replace function public.enforce_max_categories()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.post_categories where post_id = new.post_id) > 3 then
    raise exception 'A post can have at most 3 categories'
      using errcode = 'check_violation';
  end if;
  return null;
end;
$$;

create trigger enforce_max_categories
  after insert or update on public.post_categories
  for each row execute function public.enforce_max_categories();

-- ---------------------------------------------------------------------
-- 8. Reglas de posts (sustituye a enforce_post_rules)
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

  -- updated_at solo cambia con el contenido (no con los clics)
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

-- ---------------------------------------------------------------------
-- 9. Relevancia: contador de clics (cualquiera, solo posts publicados)
-- ---------------------------------------------------------------------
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

revoke all on function public.register_click(uuid) from public;
grant execute on function public.register_click(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 10. Favoritos personales
-- ---------------------------------------------------------------------
create table public.bookmarks (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  post_id    uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

alter table public.bookmarks enable row level security;
create index bookmarks_post_id_idx on public.bookmarks (post_id);

create policy bookmarks_select_own on public.bookmarks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy bookmarks_insert_own on public.bookmarks
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy bookmarks_delete_own on public.bookmarks
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.bookmarks from anon, authenticated;
grant select, insert, delete on public.bookmarks to authenticated;
