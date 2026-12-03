# Tasks

## 1. Base de datos

- [x] 1.1 Migración `delete_my_account()` (`security definer`; el admin y anon no pueden usarla; las cascadas borran perfil, posts y favoritos).
- [x] 1.2 Tests pgTAP:
  - Un usuario se borra con sus posts y favoritos.
  - El admin recibe un error.
  - anon no puede ejecutarla.
  - RLS de `bookmarks`: solo los propios en select, insert y delete.
- [x] 1.3 `pnpm db:reset` + `pnpm db:test` en verde y tipos regenerados (`pnpm db:types`).

## 2. Favoritos

- [x] 2.1 `features/bookmarks/`:
  - `api.ts`.
  - `useBookmarks()` con mutación optimista y favorito pendiente tras el login.
  - `BookmarkButton`.
  - Test del helper del favorito pendiente.
- [x] 2.2 `PostCard` y `PostRow` con enlace estirado y ★. Verificar en el navegador:
  - Inclinación.
  - Cursor "Open ↗".
  - Clic y clic central cuentan.
  - El ★ no abre el recurso.
  - Foco con teclado.
- [x] 2.3 Filtro "Saved" (`?saved=1`) en `ResultsToolbar`/`ExplorerPage`/`filterPosts`, con test, y su estado vacío.
- [x] 2.4 Verificar sin sesión: ★ → login → vuelve con el favorito guardado.

## 3. Cuenta

- [x] 3.1 Rutas:
  - `/account`.
  - `/admin`.
  - Redirecciones de `/dashboard/*`.
  - `LoginPage` vuelve a `/`.
  - Submit vuelve a `/account`.
- [x] 3.2 `AccountPage`:
  - Cabecera de perfil y contadores.
  - Pestañas My posts / Saved (`?tab=`) y filtro por estado (`?status=`).
  - Estados vacíos.
- [x] 3.3 `MyPostRow`: estado, fecha, motivo de rechazo, editar, abrir y borrar (con confirmación e invalidación).
- [x] 3.4 Cerrar sesión y borrar la cuenta (diálogo con `DELETE`, limpieza de Storage y RPC). Verificar en local con el usuario dev; el admin ve el error.
- [x] 3.5 Menú de cuenta nuevo. Borrar el código heredado (`DashboardLayout`, `Sidebar`, `MyPostsPage`, `ProfilePage`, `ManagedPostCard`, `Label`). Actualizar la política de privacidad.

## 4. Cierre

- [x] 4.1 `pnpm check` y `pnpm db:test` en verde. JS inicial ≈ 122 KB gzip (+1 KB como mucho). Probar en móvil (375 px) sin errores de consola.
- [x] 4.2 Actualizar `docs/PLAN-REDISENO.md` (Fase 5 y nota del relleno de imágenes en la Fase 6).

## Workflow follow-up

- **El propietario:** `pnpm db:push` de la migración tras fusionar la PR.
- **Tras la revisión:** `/openspec-archive-change account-page`.
