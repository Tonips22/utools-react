# Design

## Context

- **Lo que ya existe en BD:**
  - `profiles` solo guarda `id`, `is_admin` y `created_at`. El nombre, el avatar, el email, el proveedor y el último acceso viven en `auth.users`, que el cliente no puede leer.
  - El trigger `protect_profile_admin_flag` impide que cualquier cliente (`anon`/`authenticated`) cambie `is_admin`, también el admin. Por eso hoy los roles solo se cambian desde Studio.
  - `categories` ya tiene `slug`, `icon`, `color`, `description` y `sort_order`, y la política `categories_admin_all` deja al admin escribir.
  - `post_categories.category_id` tiene `on delete cascade`: borrar una categoría hoy deja posts sin ella en silencio. El trigger `enforce_max_categories` limita a 3 por post.
  - El bucket `post-images` usa la carpeta `<uid>/`. El admin puede borrar cualquier objeto, pero solo listar su carpeta.
- **Front:**
  - El panel (`features/admin`) carga cada sección en diferido.
  - El catálogo (`features/catalog`) se cachea en `localStorage` y se refresca en segundo plano.
  - `CategoryIcon` importa uno a uno 17 iconos de Lucide.
- **Edge Functions:** `fetch-metadata` ya resuelve el usuario con `/auth/v1/user` y lleva `verify_jwt = false`. `notify-admin` sigue el mismo patrón.

## Goals / Non-Goals

**Goals:**
- Que todo lo que pide la seguridad pase por la BD: funciones `security definer` que comprueban `is_admin()`, y no comprobaciones en el cliente.
- Ningún dato de `auth.users` sale de la BD salvo hacia el admin.
- El JS inicial apenas cambia: ≤ 1 KB gzip (medido: +0,9 KB, por chunks compartidos con el panel y la carga diferida de iconos).

**Non-Goals:**
- Tiempo real (Realtime) en el panel: basta con recargar al volver a la pestaña, como en la 6a.
- Paginación de usuarios en servidor: son cientos como mucho, así que se filtran en memoria.

## Decisions

### 1. Usuarios y autores: una RPC `admin_list_users()`
- `security definer` y `set search_path = ''`. Si `not is_admin()`, lanza `42501`.
- Devuelve, por usuario:
  - `id`, `email`.
  - `name`: `raw_user_meta_data->>'full_name'`, `'name'` o `'user_name'`, por ese orden.
  - `avatar_url` y `provider` (`raw_app_meta_data->>'provider'`).
  - `created_at`, `last_sign_in_at`, `is_admin`.
  - Recuentos de posts por estado, con un `left join` agregado.
- La cola y la lista de posts usan la misma query (`useAdminUsers`, TanStack Query) para pintar el autor por `userId`. Así se evita un join por post y una segunda RPC.
- **Alternativa descartada:** copiar el nombre y el avatar a `profiles` con un trigger. Duplica datos que cambian en cada login con OAuth y necesita un backfill.

### 2. Cambio de rol: `set_user_admin(p_user uuid, p_admin boolean)`
- `security definer`. Exige `is_admin()` y rechaza `p_user = auth.uid()` cuando `p_admin = false`.
- Como se ejecuta como `postgres`, el trigger `protect_profile_admin_flag` (que solo actúa con `anon`/`authenticated`) no lo bloquea.
- No se toca la política de `profiles`.
- Con varios admins, cualquiera de ellos puede dar o quitar el rol a otro. Se acepta: es un proyecto personal.

### 3. Categorías
- **Crear y editar:** `insert`/`update` directos con supabase-js (la RLS ya lo cubre).
- **Restricciones nuevas** en la migración: longitud del nombre (1–40) y de la descripción (≤ 160). Los `unique` de `nombre` y `slug` ya existen; el error `23505` se traduce al campo repetido.
- **Orden:** RPC `reorder_categories(p_ids int[])`, que asigna `sort_order = posición` en una sola sentencia. Así el orden nunca queda a medias, como pasaría con N `update`.
- **Borrado:** RPC `delete_category(p_id int, p_reassign_to int default null)`. En una transacción:
  1. `insert … select … on conflict do nothing` hacia la categoría destino.
  2. `delete` de la categoría.

  Si tiene posts y `p_reassign_to` es `null`, lanza un error.
  - El tope de 3 no se puede superar: el post pierde una categoría y gana como mucho una.
  - Ojo: el trigger `enforce_max_categories` se evalúa por fila tras el insert, cuando la origen aún existe. Por eso primero se borran las filas de la origen y luego se insertan las de la destino.
- **Iconos:** lista cerrada de unos 40 iconos de Lucide, partida en dos módulos para no engordar el JS inicial:
  - **Base:** los 17 actuales, en `CategoryIcon`, igual que hoy.
  - **Extra:** unos 25 más (music, code, database, globe, camera, box, layers, cpu, file-text, book-open, map, chart-bar, lock, mail, users, video, gamepad-2, brush, terminal…), en `categoryIconsExtra.ts`.
    - `CategoryIcon` lo importa con `import()` solo si una categoría usa un icono que no está en la base. Mientras carga, pinta `Tag`.
    - El selector del panel importa los dos.
  - **Alternativa descartada:** permitir cualquier nombre de Lucide, que obligaría a cargar la librería entera o un chunk por icono.
- **Color:** `<input type="color">` y 8 colores sugeridos. Se guarda como `#rrggbbcc`, igual que los actuales.
- **Arrastrar:** HTML5 drag and drop nativo en la lista, más botones ↑/↓ (accesibles con teclado). Sin librerías: es una lista corta en un chunk del panel.
- **Catálogo:** tras cualquier cambio se invalida la query del catálogo y su caché en `localStorage`, para que el explorador del propio admin lo vea al momento.

### 4. Email: `notify-admin`
- **Flujo:** `save.ts`, tras guardar un post como `pending` de un usuario que no es admin (alta o reenvío de uno rechazado), llama a la función sin `await` bloqueante, con `.catch(() => {})`.
- **La función:**
  1. Resuelve el usuario con `/auth/v1/user` (mismo patrón que `fetch-metadata`; `verify_jwt = false`).
  2. Con la service key lee el post y comprueba:
     - que sea suyo;
     - que esté `pending`;
     - que `updated_at` sea de hace menos de 5 minutos;
     - que `notified_at` sea nulo o de hace más de 10 minutos.
  3. Marca `notified_at = now()` con un `update … where notified_at is null or notified_at < now() - interval '10 minutes' returning`. Es atómico, así que dos peticiones a la vez envían un solo email.
  4. Envía con `fetch('https://api.resend.com/emails')`.
- **Variables:**
  - `RESEND_API_KEY` y `ADMIN_EMAIL`.
  - `APP_URL` (por defecto `https://utools.tonygt.dev`) para el enlace.
  - `EMAIL_FROM` (por defecto `Utools <onboarding@resend.dev>` hasta que se verifique un dominio en Resend).
- **Sin `RESEND_API_KEY`:** se registra el email con `console.log` y se responde `200`.
- **Plantilla:** HTML sencillo en línea, en `_shared/email.ts`, con escape de HTML y su test.
- **Única columna nueva:** `posts.notified_at timestamptz`. El trigger `enforce_post_rules` la conserva (`new.notified_at := old.notified_at`) para clientes no admin, para que un usuario no pueda forzar o bloquear avisos.
- **Alternativa descartada:** Database Webhook. Decidido en la 6a: hace falta configurarlo a mano en cada entorno y no sabe si el autor es admin sin otra consulta.

### 5. Imágenes huérfanas
- **RPC `admin_orphan_images()`** (`security definer`, solo admin):
  - Devuelve `name` y `size` de `storage.objects` del bucket `post-images` con `created_at < now() - interval '24 hours'`.
  - Excluye las rutas que aparecen en `imagen`, `thumbnail` o `favicon` de algún post.
  - Las URLs públicas se convierten a ruta quitando el prefijo `/storage/v1/object/public/post-images/`.
  - Leer `storage.objects` desde SQL está permitido. Lo que Supabase no admite es borrar con SQL, así que el borrado va por la API de Storage.
- **Borrado:** `supabase.storage.from('post-images').remove(names)` en lotes de 100, con la política `post_images_admin_delete` que ya existe. Progreso y recuento de fallos.
  - Storage borra con `delete … returning`, que también exige poder leer el archivo. Se añade la política `post_images_admin_select` (el admin ve todo el bucket). Sin ella, el borrado de archivos de otros usuarios fallaba sin error, también al borrar posts ajenos desde la 6a.
- Panel compacto en `/admin/posts`, junto al de relleno (`BackfillPanel`). Solo se muestra si hay huérfanas.

### 6. Filtro por autor en `/admin/posts`
- Parámetro `?author=<uuid>` en la URL, con un chip "By <nombre> ✕" para quitarlo.
- Desde `/admin/users`, el recuento de posts enlaza ahí.

## Risks / Trade-offs

- **Volumen de `admin_list_users()`.** Devuelve a todos los usuarios de una vez. → Aceptable con cientos; si crece, se añade paginación con `limit/offset` sin cambiar la spec.
- **Correo de Resend sin dominio verificado.** Con `onboarding@resend.dev`, Resend solo entrega a la dirección de la propia cuenta. → Vale si `ADMIN_EMAIL` es esa dirección; se documenta en el README cómo verificar `tonygt.dev`.
- **Ventana de 24 h.** Una imagen subida y abandonada hace menos de 24 h no se limpia hasta el día siguiente. → Es intencionado.
- **Borrar en Storage es irreversible.** → Diálogo de confirmación con el número de archivos y el tamaño. La RPC vuelve a calcular la lista justo antes de borrar.
- **Varios admins.** Cualquiera puede quitar el rol a los demás. → Se acepta; no se puede quitar a sí mismo, así que siempre queda al menos uno.

## Migration Plan

1. Migración `admin_management`:
   - Restricciones de `categories`.
   - `posts.notified_at` y actualización de `enforce_post_rules`.
   - RPCs con `revoke … from public, anon` y `grant … to authenticated`.
2. Tests pgTAP en `supabase/tests/database/admin.test.sql`.
3. **Producción (propietario):**
   1. `pnpm db:push`.
   2. `supabase secrets set RESEND_API_KEY=… ADMIN_EMAIL=…`.
   3. `supabase functions deploy notify-admin`.

   El front tolera que la función aún no exista (la llamada falla en silencio).
4. **Vuelta atrás:**
   - Revertir el front basta: las RPCs nuevas no las usa nadie más.
   - `notified_at` es nullable y no afecta a nada existente.
