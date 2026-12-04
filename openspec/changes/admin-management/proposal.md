# Proposal

## Why

La 6a dejó la moderación resuelta, pero el admin sigue teniendo que entrar en Supabase Studio para todo lo demás: crear o reordenar categorías, ver quién usa la app, dar permisos de admin o limpiar imágenes que ya no usa ningún post. Además, no se entera de que hay posts nuevos hasta que abre la app. La 6b cierra el panel para que el día a día no salga de `/admin`.

## What Changes

- **Categorías** (`/admin/categories`): crear, editar (nombre, slug, color, icono de una lista, descripción), reordenar arrastrando (o con botones, accesible con teclado) y borrar. Una categoría con posts solo se puede borrar eligiendo a cuál se reasignan. Los cambios se ven en el explorador al recargar el catálogo.
- **Usuarios** (`/admin/users`): lista con avatar, nombre, email, proveedor, alta, último acceso y nº de posts por estado. Búsqueda por nombre o email. Conceder o quitar admin; el admin no puede quitárselo a sí mismo.
- **Autor en la cola y en la lista de posts**: avatar y nombre de quien envió cada post.
- **Email al admin**: al enviar un post nuevo, o al reenviar uno rechazado, la app llama a la Edge Function `notify-admin`, que manda un email con Resend a `ADMIN_EMAIL`. Si falla, el envío del post no se ve afectado.
- **Limpieza de imágenes huérfanas** (en `/admin/posts`): cuenta los archivos de `post-images` que no usa ningún post (con más de 24 h, para no tocar subidas en curso) y permite borrarlos tras confirmar.
- **BD**: funciones `security definer` solo para el admin (lista de usuarios, cambio de rol, reordenar y borrar categorías con reasignación, lista de huérfanos) con sus tests pgTAP; una columna nueva `posts.notified_at` para no repetir avisos y límites de longitud en `categories`.

Fuera de alcance: borrar o bloquear usuarios desde el panel, estadísticas de clics por periodo, emails al autor (aprobado o rechazado) y resúmenes diarios.

## Capabilities

### New Capabilities
- `category-management`: administración de las categorías del catálogo (alta, edición, orden y borrado con reasignación).
- `user-management`: lista de usuarios para el admin y gestión del rol de admin.
- `admin-notifications`: aviso por email al admin cuando hay un post que revisar.

### Modified Capabilities
- `admin-moderation`: el panel suma las secciones Categories y Users; la cola y la lista de posts muestran el autor; nueva limpieza de imágenes huérfanas.

## Impact

- **Frontend**: `src/features/admin/` (nuevas `AdminCategories`, `AdminUsers`, `OrphanImagesPanel`, pestañas en `AdminLayout`, autor en `ModerationQueue` y `AdminPosts`), `App.tsx` (rutas lazy), `lib/db.ts` (nuevas llamadas), `features/catalog/CategoryIcon.tsx` (iconos extra en un módulo aparte que solo se carga si hace falta), `features/submit/save.ts` (llamada a `notify-admin`).
- **BD**: una migración nueva con funciones RPC y un test pgTAP `admin.test.sql`. Hay que aplicarla en producción con `pnpm db:push` (lo hace el propietario).
- **Edge Functions**: nueva `supabase/functions/notify-admin` (+ test de la plantilla). Secrets `RESEND_API_KEY` y `ADMIN_EMAIL` y despliegue: los hace el propietario. Sin `RESEND_API_KEY` (en local), la función solo escribe el email en el log.
- **Dependencias**: ninguna nueva (Resend se llama por HTTP con `fetch`).
- **Rendimiento**: todo va en chunks del panel; el JS inicial no cambia.
