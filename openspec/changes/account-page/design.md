# Design

## Context

Ver proposal.md (Why).

Estado actual:
- `/dashboard` usa `DashboardLayout` + `Sidebar`, con `MyPostsPage` (tarjetas heredadas `ManagedPostCard`) y `ProfilePage`, todo en JSX.
- La tabla `bookmarks (user_id, post_id, created_at)` existe con RLS (select/insert/delete propios) desde la Fase 1, pero sin tests.
- `posts.usuario_id`, `profiles.id` y `bookmarks.user_id` referencian `auth.users` con `on delete cascade`.
- Storage: cada usuario puede listar y borrar su carpeta `post-images/<uid>/`; el admin puede borrar cualquier archivo.
- `PostCard` y `PostRow` son un `<a>` completo, y `PostCard` tiene la inclinación holo.

## Goals / Non-Goals

**Goals:**
- Una sola página de cuenta, rápida y coherente con el explorador.
- Favoritos con respuesta instantánea y sin coste para quien no tiene sesión.
- Cumplir lo que promete la política de privacidad: borrar la cuenta sin intervención del admin.

**Non-Goals:**
- Editar el nombre o el avatar (vienen del proveedor OAuth).
- El panel de admin (Fase 6): solo se mueve su ruta.
- Colecciones o carpetas de favoritos.

## Decisions

### Rutas
- `/account` con `RequireAuth`, en carga diferida. Estado en la URL: `?tab=saved` y `?status=pending|published|rejected`.
- Redirecciones:
  - `/dashboard`, `/dashboard/my-posts` y `/dashboard/profile` → `/account`.
  - `/dashboard/admin` → `/admin` (`RequireAuth admin`, con el `AdminPage` actual).
- `LoginPage`, tras entrar sin `from`, vuelve a `/` (antes a `/dashboard`).
- `SubmitForm`/`SubmitPage` vuelven a `/account`.

### Datos de la cuenta
- Mis posts: `getUserPosts` (ya existe) en TanStack Query `["my-posts", uid]`. Los contadores se calculan en el cliente desde esa lista, sin peticiones extra.
- Borrar un post: `deletePostCascade` (ya borra las 3 imágenes). Después se invalidan `["my-posts"]` y, si estaba publicado, `["catalog"]`.
- Filas propias (`MyPostRow`): miniatura o favicon, título, dominio, estado con color, fecha y motivo de rechazo. Acciones:
  - Editar.
  - Abrir (si está publicado).
  - Borrar, con `ConfirmDialog`.

### Favoritos
- `features/bookmarks/api.ts`: `listBookmarks()`, `addBookmark(id)` y `removeBookmark(id)` con `getSupabase()`. Fuera de `lib/db.ts` para no arrastrarlo al bundle inicial; la API solo se importa de forma diferida.
- `useBookmarks()`:
  - Query `["bookmarks", uid]` (solo con usuario) → `Set<string>`.
  - `toggle(id)` es una mutación optimista: `onMutate` actualiza la caché, `onError` la restaura y avisa.
  - Sin usuario, `toggle` guarda `{ postId, path }` en `sessionStorage`, recuerda la ruta de vuelta (`rememberReturnPath`, Fase 4) y navega a `/login`.
  - Al haber sesión, un efecto aplica el favorito pendiente una sola vez.
- `BookmarkButton`: `aria-pressed`, `aria-label` ("Save"/"Remove from saved") y `data-cursor`. Usa `stopPropagation` y `preventDefault` para no abrir el enlace ni contar el clic.

### Tarjeta y fila con botón
Un `<button>` dentro de `<a>` no es HTML válido. Por eso:
- La raíz pasa a ser un `<article>`, que conserva la clase `holo-card` y la inclinación.
- Dentro va un `<a>` con un `::after` que cubre toda la tarjeta ("enlace estirado"); el foco y el cursor "Open ↗" siguen en él.
- El botón de guardar va encima (`z-10`):
  - En la tarjeta, arriba a la derecha sobre la imagen.
  - En la fila, antes de la flecha.
  - Visible al pasar el ratón o al enfocar; siempre visible si ya está guardado y en pantallas táctiles.

### Filtro "Saved"
- `?saved=1`, que solo se aplica con sesión (sin sesión se ignora).
- `filterPosts` recibe un `Set` opcional de ids.
- Botón en `ResultsToolbar`, junto al contador, solo con sesión. Lleva el número de favoritos.
- Estado vacío propio: "No saved tools yet. Tap ★ on any tool to keep it here."

### Borrar la cuenta
- Migración nueva con `public.delete_my_account()`:
  - `security definer`, `search_path = ''`.
  - Si `auth.uid()` es null o el usuario es admin, lanza un error.
  - Si no, `delete from auth.users where id = auth.uid()`. Las cascadas borran el perfil, los posts y sus categorías, y los favoritos.
  - `revoke` a `public`/`anon`, `grant execute` a `authenticated`.
- Cliente, en este orden:
  1. Borrar los archivos de la carpeta del usuario en Storage (listar y borrar por lotes) y las imágenes de sus posts fuera de esa carpeta. Es un "best effort": un fallo solo deja huérfanos, nunca rompe nada.
  2. Llamar a la RPC.
  3. `signOut` en local, toast y navegación a `/`.
  4. Invalidar `["catalog"]`.
- Storage no se toca desde SQL porque Supabase bloquea borrar `storage.objects` directamente; se usa su API.
- Confirmación: un diálogo propio con un input que exige escribir `DELETE`.
- **Alternativa descartada:** una Edge Function con `auth.admin.deleteUser`. Funciona igual pero añade un despliegue y la service key en el entorno de la función.

### Menú de cuenta y limpieza
- Menú: Add tool · My account · Saved (`/?saved=1`) · Admin (si es admin) · Sign out.
- Se borran `DashboardLayout.jsx`, `Sidebar.jsx`, `MyPostsPage.jsx`, `ProfilePage.jsx`, `ManagedPostCard.jsx` y `ui/Label.tsx` (si queda sin uso).

## Risks / Trade-offs

- **[El enlace estirado cambia la estructura de la tarjeta]** → Verificar en el navegador:
  - Inclinación.
  - Cursor "Open ↗".
  - Clic central.
  - Foco con teclado.
  - El clic en ★ no abre el recurso.
- **[Borrar la cuenta es irreversible]** → Confirmación escrita. El admin no puede borrarse. Tests pgTAP de la función.
- **[La RPC necesita poder borrar en `auth.users`]** → Se comprueba en local. En Supabase, `postgres` (dueño de la función) tiene ese permiso.
- **[Imágenes de posts antiguos en carpetas de otro usuario]** → Se intentan borrar por URL. Si la política lo impide, quedan huérfanas; el admin las limpiará en la Fase 6.
