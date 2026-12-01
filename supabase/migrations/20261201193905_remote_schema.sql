SET local check_function_bodies = off;

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "service_role";

CREATE SEQUENCE "public"."categories_id_seq" AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1 NO CYCLE;

CREATE TABLE "public"."categories" (
  "id"     integer NOT NULL DEFAULT nextval('public.categories_id_seq'::regclass),
  "nombre" text    NOT NULL,
  "color"  text    DEFAULT '374151CC'::text,
  CONSTRAINT "categories_nombre_key" UNIQUE (nombre),
  CONSTRAINT "categories_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."categories"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."post_categories" (
  "post_id"     uuid    NOT NULL,
  "category_id" integer NOT NULL,
  CONSTRAINT "post_categories_pkey" PRIMARY KEY (post_id, category_id)
);

ALTER TABLE "public"."post_categories"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."posts" (
  "id"          uuid                        NOT NULL DEFAULT gen_random_uuid(),
  "titulo"      text                        NOT NULL,
  "descripcion" text,
  "imagen"      text,
  "enlace"      text                        NOT NULL,
  "estado"      text                        DEFAULT 'pending'::text,
  "usuario_id"  uuid,
  "created_at"  timestamp without time zone DEFAULT now(),
  CONSTRAINT "posts_estado_check" CHECK ((estado = ANY (ARRAY['published'::text, 'refused'::text, 'pending'::text]))),
  CONSTRAINT "posts_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."posts"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."profiles" (
  "id"         uuid                     NOT NULL,
  "is_admin"   boolean                  NOT NULL DEFAULT false,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "profiles_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."profiles"
  ENABLE ROW LEVEL SECURITY;

ALTER SEQUENCE "public"."categories_id_seq" OWNED BY "public"."categories"."id";

CREATE OR REPLACE FUNCTION public.auto_create_profiles()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  AS $function$begin
  insert into public.profiles (id, is_admin, created_at)
  values (new.id, false, now());
  return new;
end;$function$;

CREATE OR REPLACE FUNCTION public.enforce_post_rules()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
  -- Enlaces sin protocolo ("www.example.com") → https://
  if new.enlace is not null and position('://' in new.enlace) = 0 then
    new.enlace := 'https://' || new.enlace;
  end if;

  -- Usuarios normales: todo lo que crean o editan vuelve a revisión,
  -- y no pueden cambiar el autor ni la fecha.
  if current_user in ('anon', 'authenticated') and not public.is_admin() then
    new.estado := 'pending';
    if tg_op = 'UPDATE' then
      new.usuario_id := old.usuario_id;
      new.created_at := old.created_at;
    end if;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.handle_auth_user_insert()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
BEGIN
  -- Intentar insertar; si ya existe, no hacer nada
  INSERT INTO public.profiles (id, is_admin, created_at)
  VALUES (NEW.id, false, now())
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
begin
  insert into public.profiles (id)
  values (new.id);
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.is_admin()
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = (select auth.uid())),
    false
  );
$function$;

CREATE OR REPLACE FUNCTION public.protect_profile_admin_flag()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.is_admin := false;
    else
      new.is_admin := old.is_admin;
    end if;
  end if;
  return new;
end;
$function$;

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

ALTER TABLE "public"."post_categories"
  ADD CONSTRAINT "post_categories_category_id_fkey" FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE CASCADE;

ALTER TABLE "public"."posts"
  ADD CONSTRAINT "posts_enlace_http" CHECK ((enlace ~* '^https?://'::text)) NOT VALID;

ALTER TABLE "public"."post_categories"
  ADD CONSTRAINT "post_categories_post_id_fkey" FOREIGN KEY (post_id) REFERENCES public.posts(id) ON DELETE CASCADE;

ALTER TABLE "public"."posts"
  ADD CONSTRAINT "posts_usuario_id_fkey" FOREIGN KEY (usuario_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

CREATE TRIGGER create_profile_on_auth_user_insert
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_auth_user_insert();

CREATE TRIGGER enforce_post_rules
  BEFORE INSERT OR UPDATE ON public.posts
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_post_rules();

CREATE TRIGGER protect_profile_admin_flag
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_admin_flag();

CREATE POLICY "categories_admin_all" ON "public"."categories"
  FOR ALL
  TO "authenticated"
  USING (( SELECT public.is_admin() AS is_admin))
  WITH CHECK (( SELECT public.is_admin() AS is_admin));

CREATE POLICY "categories_select_all" ON "public"."categories"
  FOR SELECT
  TO PUBLIC
  USING (true);

CREATE POLICY "post_categories_admin_all" ON "public"."post_categories"
  FOR ALL
  TO "authenticated"
  USING (( SELECT public.is_admin() AS is_admin))
  WITH CHECK (( SELECT public.is_admin() AS is_admin));

CREATE POLICY "post_categories_delete_own" ON "public"."post_categories"
  FOR DELETE
  TO PUBLIC
  USING ((EXISTS ( SELECT 1
   FROM public.posts
  WHERE ((posts.id = post_categories.post_id) AND (posts.usuario_id = auth.uid())))));

CREATE POLICY "post_categories_insert_own" ON "public"."post_categories"
  FOR INSERT
  TO PUBLIC
  WITH CHECK ((EXISTS ( SELECT 1
   FROM public.posts
  WHERE ((posts.id = post_categories.post_id) AND (posts.usuario_id = auth.uid())))));

CREATE POLICY "post_categories_select_own" ON "public"."post_categories"
  FOR SELECT
  TO PUBLIC
  USING ((EXISTS ( SELECT 1
   FROM public.posts
  WHERE ((posts.id = post_categories.post_id) AND (posts.usuario_id = auth.uid())))));

CREATE POLICY "post_categories_select_published" ON "public"."post_categories"
  FOR SELECT
  TO PUBLIC
  USING ((EXISTS ( SELECT 1
   FROM public.posts
  WHERE ((posts.id = post_categories.post_id) AND (posts.estado = 'published'::text)))));

CREATE POLICY "posts_admin_delete" ON "public"."posts"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT public.is_admin() AS is_admin));

CREATE POLICY "posts_admin_select" ON "public"."posts"
  FOR SELECT
  TO "authenticated"
  USING (( SELECT public.is_admin() AS is_admin));

CREATE POLICY "posts_admin_update" ON "public"."posts"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT public.is_admin() AS is_admin))
  WITH CHECK (( SELECT public.is_admin() AS is_admin));

CREATE POLICY "posts_delete_own" ON "public"."posts"
  FOR DELETE
  TO PUBLIC
  USING ((auth.uid() = usuario_id));

CREATE POLICY "posts_insert_authenticated" ON "public"."posts"
  FOR INSERT
  TO PUBLIC
  WITH CHECK ((auth.uid() = usuario_id));

CREATE POLICY "posts_select_own" ON "public"."posts"
  FOR SELECT
  TO PUBLIC
  USING ((auth.uid() = usuario_id));

CREATE POLICY "posts_select_published" ON "public"."posts"
  FOR SELECT
  TO PUBLIC
  USING ((estado = 'published'::text));

CREATE POLICY "posts_update_own" ON "public"."posts"
  FOR UPDATE
  TO PUBLIC
  USING ((auth.uid() = usuario_id))
  WITH CHECK ((auth.uid() = usuario_id));

CREATE POLICY "Profiles: admins can select all" ON "public"."profiles"
  FOR SELECT
  TO "authenticated"
  USING (( SELECT public.is_admin() AS is_admin));

CREATE POLICY "Profiles: users can delete their own" ON "public"."profiles"
  FOR DELETE
  TO "authenticated"
  USING (((( SELECT auth.uid() AS uid) IS NOT NULL) AND (( SELECT auth.uid() AS uid) = id)));

CREATE POLICY "Profiles: users can insert their own" ON "public"."profiles"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (((( SELECT auth.uid() AS uid) IS NOT NULL) AND (( SELECT auth.uid() AS uid) = id)));

CREATE POLICY "Profiles: users can select their own" ON "public"."profiles"
  FOR SELECT
  TO "authenticated"
  USING (((( SELECT auth.uid() AS uid) IS NOT NULL) AND (( SELECT auth.uid() AS uid) = id)));

CREATE POLICY "Profiles: users can update their own" ON "public"."profiles"
  FOR UPDATE
  TO "authenticated"
  USING (((( SELECT auth.uid() AS uid) IS NOT NULL) AND (( SELECT auth.uid() AS uid) = id)))
  WITH CHECK (((( SELECT auth.uid() AS uid) IS NOT NULL) AND (( SELECT auth.uid() AS uid) = id)));

CREATE POLICY "Allow authenticated delete" ON "storage"."objects"
  FOR DELETE
  TO "authenticated"
  USING (((bucket_id = 'post-images'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

CREATE POLICY "Allow authenticated select" ON "storage"."objects"
  FOR SELECT
  TO "authenticated"
  USING (((bucket_id = 'post-images'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

CREATE POLICY "post_images_admin_delete" ON "storage"."objects"
  FOR DELETE
  TO "authenticated"
  USING (((bucket_id = 'post-images'::text) AND ( SELECT public.is_admin() AS is_admin)));

CREATE POLICY "post_images_insert_own_folder" ON "storage"."objects"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (((bucket_id = 'post-images'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

CREATE POLICY "post_images_update_own_folder" ON "storage"."objects"
  FOR UPDATE
  TO "authenticated"
  USING (((bucket_id = 'post-images'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)))
  WITH CHECK (((bucket_id = 'post-images'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));

COMMENT ON COLUMN "public"."categories"."color" IS 'color of the label';

COMMENT ON TABLE "public"."profiles" IS 'perfiles de los usuarios logueados';

GRANT EXECUTE ON FUNCTION "public"."auto_create_profiles"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."auto_create_profiles"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."auto_create_profiles"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."auto_create_profiles"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."enforce_post_rules"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."enforce_post_rules"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."enforce_post_rules"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."enforce_post_rules"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."handle_auth_user_insert"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."handle_auth_user_insert"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_auth_user_insert"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_auth_user_insert"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."handle_new_user"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."handle_new_user"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_new_user"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_new_user"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."is_admin"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."is_admin"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."is_admin"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."is_admin"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."protect_profile_admin_flag"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."protect_profile_admin_flag"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."protect_profile_admin_flag"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."protect_profile_admin_flag"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."search_posts"(text, text[]) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."search_posts"(text, text[]) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."search_posts"(text, text[]) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."search_posts"(text, text[]) TO "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."categories_id_seq" TO "anon", "authenticated";

REVOKE ALL ON SEQUENCE "public"."categories_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."categories_id_seq" TO "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."categories_id_seq" TO "service_role";

REVOKE ALL ON TABLE "public"."categories" FROM "anon";

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."categories" TO "anon";

REVOKE ALL ON TABLE "public"."categories" FROM "authenticated";

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."categories" TO "authenticated";

REVOKE ALL ON TABLE "public"."categories" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."categories" TO "postgres";

REVOKE ALL ON TABLE "public"."categories" FROM "service_role";

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."categories" TO "service_role";

REVOKE ALL ON TABLE "public"."post_categories" FROM "anon";

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."post_categories" TO "anon";

REVOKE ALL ON TABLE "public"."post_categories" FROM "authenticated";

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."post_categories" TO "authenticated";

REVOKE ALL ON TABLE "public"."post_categories" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."post_categories" TO "postgres";

REVOKE ALL ON TABLE "public"."post_categories" FROM "service_role";

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."post_categories" TO "service_role";

REVOKE ALL ON TABLE "public"."posts" FROM "anon";

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."posts" TO "anon";

REVOKE ALL ON TABLE "public"."posts" FROM "authenticated";

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."posts" TO "authenticated";

REVOKE ALL ON TABLE "public"."posts" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."posts" TO "postgres";

REVOKE ALL ON TABLE "public"."posts" FROM "service_role";

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."posts" TO "service_role";

REVOKE ALL ON TABLE "public"."profiles" FROM "anon";

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "anon";

REVOKE ALL ON TABLE "public"."profiles" FROM "authenticated";

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "authenticated";

REVOKE ALL ON TABLE "public"."profiles" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "postgres";

REVOKE ALL ON TABLE "public"."profiles" FROM "service_role";

GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLES TO "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLES TO "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLES TO "postgres";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLES TO "service_role";

