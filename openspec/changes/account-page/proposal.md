# Proposal

## Why

La zona de usuario es lo último que queda del diseño antiguo: un `/dashboard` con barra lateral, dos páginas en JS heredado ("My posts" con tarjetas viejas y "Profile" con datos de poco valor, como el ID de la cuenta), y nada que conecte con el explorador nuevo. Además:
- Para un directorio personal, guardar favoritos es lo más útil que falta. La tabla `bookmarks` existe desde la Fase 1, pero no se usa.
- La política de privacidad promete que se puede borrar la cuenta, y la app no permite hacerlo.

## What Changes

- **Nueva página `/account`** que sustituye a `/dashboard/*` (que redirige):
  - Cabecera: avatar, nombre, email, proveedores conectados y "miembro desde".
  - Contadores: publicados, pendientes y rechazados.
  - Pestañas **My posts** (filtro por estado; editar, abrir y borrar; motivo de rechazo visible) y **Saved** (mis favoritos).
  - Cerrar sesión y **borrar la cuenta**: borra el usuario, todos sus posts (también los publicados) y sus imágenes, tras escribir una palabra de confirmación.
- **Favoritos:**
  - Botón de guardar (icono de marcador; la estrella ya indica "featured") en tarjetas y filas, visible para todos. Sin sesión, lleva al login; al volver, el favorito queda guardado.
  - Botón "Saved" en la barra de resultados del explorador (`?saved=1`), combinable con la búsqueda y la categoría.
- **El panel de admin pasa a `/admin`** (su contenido se construye en la Fase 6).
- **Menú de cuenta:** Add tool, My account, Saved, Admin y Sign out.
- **Se borra el código heredado:**
  - `DashboardLayout`, `Sidebar`, `MyPostsPage`, `ProfilePage`, `ManagedPostCard` y `ui/Label`.
  - Todo lo de cuenta queda en TypeScript.
- **Política de privacidad:** el texto dice cómo borrar la cuenta desde `/account`.

## Capabilities

### New Capabilities
- `account`: página de cuenta (perfil, contadores, mis posts por estado y sus acciones, sesión y borrado de cuenta) y redirecciones de las rutas antiguas.
- `bookmarks`: guardar y quitar favoritos desde el catálogo, también sin sesión (tras el login).

### Modified Capabilities
- `catalog-explorer`:
  - El estado en la URL incluye `saved`.
  - La tarjeta y la fila siguen siendo el enlace, salvo el botón de guardar.
  - Nuevo filtro de favoritos.

## Impact

- **Código nuevo:**
  - `src/features/account/*` (TS).
  - `src/features/bookmarks/*`: API, hook y botón.
- **Código modificado:**
  - `PostCard` y `PostRow`: el botón de guardar obliga a reestructurarlas. Ahora son un contenedor con un enlace que ocupa toda la tarjeta y el botón encima, porque un botón dentro de un `<a>` no es HTML válido.
  - `ResultsToolbar`, `ExplorerPage`, `filter.ts`.
  - `Header`, `App` (rutas), `LoginPage` (tras entrar se vuelve a `/`).
  - `SubmitForm`/`SubmitPage` (vuelven a `/account`).
  - `Privacy`.
- **BD:** una migración con la función `delete_my_account()` (`security definer`; el admin no puede borrarse a sí mismo) y tests pgTAP de esa función y de la RLS de `bookmarks`. `bookmarks` no cambia.
- **Despliegue:**
  - `supabase db push` de la migración. **Lo ejecuta el propietario.**
  - No hay Edge Functions nuevas.
- **Rendimiento:**
  - Sin sesión no se descarga nada nuevo: los favoritos se piden con supabase-js, que solo se carga si hay sesión.
  - El botón de guardar añade menos de 1 KB al bundle inicial.
