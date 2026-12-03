# Design

## Context

Ver proposal.md (Why).

Lo que ya existe:
- **BD:**
  - Políticas `posts_admin_select/update/delete` y `post_images_admin_delete`.
  - El trigger `enforce_post_rules`:
    - Con el admin, registra `reviewed_at`/`reviewed_by` al cambiar el estado, pone `published_at` al publicar y borra `rejection_reason` si el estado no es `rejected`.
    - No fuerza `pending` cuando edita el admin.
  - Tests pgTAP de rechazo con motivo, destacado y publicación.
- **Front:**
  - `/admin` (marcador de posición con `RequireAuth admin`).
  - `/submit/:id`: el admin ya puede editar cualquier post.
  - `deletePostCascade` (3 imágenes).
  - `fetchLinkMetadata`/`fetchRemoteImage` y `optimizeImage` con presets.
  - `useCatalog` (solo publicados).
- **Autor de un post:** sigue sin ser visible para el admin (está en `auth.users`). Se mostrará en 6b, cuando exista la consulta de usuarios.

## Goals / Non-Goals

**Goals:**
- Vaciar la cola en segundos: una tecla por decisión y respuesta instantánea.
- Gestionar los ~160 posts sin paginar: todo en memoria y filtrado en el cliente, como el explorador.
- Rellenar las imágenes de los posts antiguos sin service key ni dependencias.

**Non-Goals (6b):**
- Categorías.
- Usuarios y roles.
- Email al admin.
- Mostrar el autor.

## Decisions

### Rutas
- `/admin` es un `AdminLayout` (cabecera con "← Utools", Header y pestañas Queue / Posts) con `<Outlet>`.
  - `index` → `ModerationQueue`.
  - `posts` → `AdminPosts`.
- Todo bajo `RequireAuth admin` y en carga diferida (un chunk propio).
- 6b añadirá `categories` y `users` como rutas hermanas.

### Datos
- `getAllPostsForAdmin()`: `select` de todos los posts con sus categorías y los campos de moderación (estado, motivo, fechas, clics, destacado, `usuario_id`). Va en TanStack Query `["admin", "posts"]`.
- La cola y la lista derivan de esa misma consulta: un cambio en una pestaña se ve en la otra sin recargar.
- `getPendingCount()` (`head: true`, `count: exact`) en `["admin", "pending-count"]`, solo si `profile.is_admin`.
- Acciones en `lib/db.ts`:
  - `setPostStatus(id, status, reason?)`.
  - `setFeatured(id, featured)`.
  - `updatePostImages(id, { thumbnail?, favicon? })`.
  - `deletePostCascade` (ya existe).
- Mutaciones optimistas sobre `["admin","posts"]`: se guarda el estado anterior y se restaura si falla.
- Al terminar se invalidan `["admin"]` y `["catalog"]` (si cambia algo publicado).

### Cola
- Lista vertical de tarjetas grandes:
  - La imagen a la izquierda (o arriba en móvil).
  - A la derecha, el texto completo y las categorías.
  - Debajo, las acciones Approve (`success`), Reject (`danger`), Edit (`neutral`) y "Visit site ↗".
- Selección:
  - Índice en estado local, con anillo visible y `aria-current`.
  - `J`/`K` mueven la selección y hacen scroll hasta el seleccionado.
  - Al aprobar o rechazar, se pasa al siguiente.
- Atajos con un `keydown` en `document`. Se ignoran si:
  - El foco está en `input`, `textarea` o `[contenteditable]`.
  - Hay un `dialog[open]`.
  - Se pulsa a la vez `Ctrl`/`Meta`/`Alt`.
- Las tarjetas muestran el atajo de cada acción (`kbd`).

### Rechazo
- `RejectDialog` (`<dialog>` nativo):
  - Motivos rápidos como chips: "Broken link", "Duplicate", "Not a developer/design tool", "Low quality or spam", "Wrong or missing details".
  - Textarea para escribir el motivo o completar el elegido (máx. 500).
- Confirmar está deshabilitado si el motivo está vacío. Al abrir, se enfoca el primer chip.

### Lista de posts
- Filtros en la URL: `?q=&status=&cat=&sort=newest|oldest|clicks|az`. Búsqueda con `filterPosts`/`normalize` del explorador.
- Escritorio: tabla semántica. Columnas:
  - Miniatura/favicon con título y dominio.
  - Estado (menú para cambiarlo).
  - Categorías.
  - Clics.
  - Destacado (estrella alternable).
  - Fecha.
  - Acciones: abrir, editar, borrar.
- Móvil: la misma información en filas apiladas, con las columnas secundarias ocultas.
- Se muestran 50 filas y "Show more", para no pintar 160 filas con imágenes de golpe.

### Relleno de imágenes
- `features/admin/backfill.ts` (función pura de orquestación, con dependencias inyectadas para poder testearla):
  - Para cada post sin `thumbnail` y con `imagen`:
    1. Descarga la imagen: con `fetch` directo si es de nuestro Storage (que tiene CORS), si no con `fetchRemoteImage`.
    2. `optimizeImage(PRESETS.thumbnail)` y sube el resultado.
  - Para cada post sin `favicon`:
    1. `fetchLinkMetadata(url)` → `fetchRemoteImage(favicon)`.
    2. `optimizeImage(PRESETS.favicon)` y sube el resultado.
  - Por último, `updatePostImages(id, …)` con lo obtenido. Si una de las dos partes falla, se guarda la otra.
- Concurrencia 3, `AbortController` para parar y progreso `{ done, total, failed[] }`. Al terminar, botón "Retry failed".
- Los archivos se suben a la carpeta del admin (la política de Storage solo deja subir a la propia).
  - **Consecuencia:** si el autor borra su cuenta, esos archivos no se borran con ella (no son de su carpeta). Se acepta: el admin puede borrarlos, y con 6b se puede añadir una limpieza.
- Si la web de un post no tiene favicon, se marca como fallido con el motivo "no icon". Al reintentar, se vuelve a intentar.

### Contador
- `usePendingCount()` en el Header, solo si el perfil es admin:
  - Punto degradado sobre el avatar.
  - Número junto a "Admin" en el menú.
  - Se refresca al volver a la pestaña (`refetchOnWindowFocus` en esa query) y se invalida tras moderar.

### SubmitForm
Si el admin guarda un post que no es suyo, navega a `/admin` (si estaba pendiente) o a `/admin/posts`, en vez de `/` o `/account`.

## Risks / Trade-offs

- **[Atajos de una tecla activados sin querer]** → Solo en la cola, nunca con un campo de texto enfocado ni con un diálogo abierto. Aprobar se puede deshacer desde la lista (cambiar el estado).
- **[El relleno tarda en webs lentas]** → La concurrencia de 3 y el timeout de 5 s de la función lo acotan a unos minutos para 157 posts. Hay que mantener la pestaña abierta; se avisa en el propio panel.
- **[Webs que bloquean bots]** → Quedan como fallidas y se puede reintentar; el resto del proceso no se para.
