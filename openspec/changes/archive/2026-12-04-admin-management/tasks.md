# Tasks

## 1. Base de datos

- [x] 1.1 Crear la migración `admin_management` (`pnpm db:new`) con:
  - Límites de longitud en `categories`.
  - `posts.notified_at` y su protección en `enforce_post_rules`.
  - Las RPCs `admin_list_users`, `set_user_admin`, `reorder_categories`, `delete_category` y `admin_orphan_images`, con `revoke`/`grant`.

  Verificar que `pnpm db:reset` aplica sin errores.
- [x] 1.2 Escribir `supabase/tests/database/admin.test.sql`. Debe cubrir:
  - Que un no admin no puede llamar a ninguna RPC.
  - Que el admin no puede quitarse el rol.
  - Que un usuario no puede cambiar `notified_at` ni `is_admin`.
  - Que `delete_category` sin destino falla con posts, y que reasigna sin duplicar ni superar 3.
  - Que `reorder_categories` deja el orden pedido.
  - Que `admin_orphan_images` ignora lo reciente y lo referenciado.

  Verificar que `pnpm db:test` pasa.

## 2. Panel: secciones y datos

- [x] 2.1 Añadir a `lib/db.ts` los tipos y llamadas (`AdminUser`, `getAdminUsers`, `setUserAdmin`, `create/update/reorder/deleteCategory`, `getOrphanImages`, `removeImages`) y verificar con `pnpm typecheck`.
- [x] 2.2 Añadir en `AdminLayout` las pestañas Categories y Users y las rutas lazy `/admin/categories` y `/admin/users` en `App.tsx`. Verificar en el navegador que cada pestaña cambia la URL, se marca y carga su chunk, y que un usuario normal es redirigido.

## 3. Categorías

- [x] 3.1 Partir los iconos en base (`CategoryIcon`) y extra (`categoryIconsExtra.ts`, con carga diferida si el nombre no está en la base). Verificar que el JS inicial no crece (`pnpm build`) y que un icono extra se pinta en el explorador.
- [x] 3.2 Añadir la lógica pura de categorías (slug a partir del nombre, validación, mover un elemento en la lista) con tests en vitest. Verificar que `pnpm test` pasa.
- [x] 3.3 Crear `AdminCategories`:
  - Lista con icono, color, nombre, slug, descripción y nº de posts.
  - Formulario de alta y edición en un diálogo: selector de icono y color, y errores de nombre o slug repetido.
  - Invalidar el catálogo y su caché tras guardar.

  Verificar en el navegador que crear "Audio" la añade al final y aparece como pestaña en `/`.
- [x] 3.4 Añadir el reordenado: arrastrar (HTML5) y botones subir/bajar accesibles, guardando con `reorder_categories` y revirtiendo si falla. Verificar que mover "Learning" a la primera posición la deja primera y se guarda (las pestañas del explorador siguen yendo por número de posts; decisión del propietario).
- [x] 3.5 Añadir el borrado con `ConfirmDialog`: si hay posts, se elige el destino de la reasignación y no se puede confirmar sin él. Verificar que borrar "Videos" reasignando a "Images" deja sus posts en "Images".

## 4. Usuarios y autores

- [x] 4.1 Crear el hook `useAdminUsers` y un componente `AuthorBadge` (avatar + nombre, o "Deleted user"). Mostrarlo en la cola y en `/admin/posts`. Verificar en el navegador que un pendiente del usuario de prueba muestra su nombre.
- [x] 4.2 Crear `AdminUsers`:
  - Búsqueda por nombre o email y orden (alta, último acceso, nº de posts).
  - Recuentos por estado enlazados a `/admin/posts?author=…`.
  - Conceder o quitar admin con confirmación y aviso; deshabilitado en la propia fila.

  Verificar con Playwright que conceder admin a `user@utools.local` le da acceso a `/admin`, y quitárselo lo revierte.
- [x] 4.3 Añadir el filtro `?author=` en `/admin/posts` con su chip para quitarlo, más un test del parseo del filtro. Verificar que `pnpm test` pasa y que el enlace desde Users filtra la lista.

## 5. Email al admin

- [x] 5.1 Crear `supabase/functions/_shared/email.ts` (plantilla HTML con escape) con su test (vitest, como el resto de `_shared`). Verificar que el test pasa y que un título con `<script>` sale escapado.
- [x] 5.2 Crear `supabase/functions/notify-admin/index.ts`:
  - Comprobaciones: usuario, autor, `pending`, `updated_at` reciente y marca atómica de `notified_at`.
  - Envío por Resend, o log si falta `RESEND_API_KEY`.
  - `verify_jwt = false` en `config.toml`.

  Verificar en local que una petición envía (loguea) una vez, que la segunda dentro de 10 min no envía nada y que un post ajeno da 403.
- [x] 5.3 Llamar a `notify-admin` desde `features/submit/save.ts` sin bloquear ni mostrar errores, solo para no admins y estado `pending`. Verificar que enviar un post como `user@utools.local` deja el email en el log y que, con la función parada, el envío sigue funcionando.
- [x] 5.4 Documentar en el README los secrets (`RESEND_API_KEY`, `ADMIN_EMAIL`, `EMAIL_FROM`, `APP_URL`), el despliegue de `notify-admin` y la verificación del dominio en Resend. Verificar que los comandos documentados coinciden con los nombres usados en la función.

## 6. Imágenes huérfanas

- [x] 6.1 Crear `OrphanImagesPanel` en `/admin/posts`:
  - Recuento y tamaño.
  - Confirmación y borrado por lotes con progreso.
  - Resultado: borradas y fallidas.
  - Solo se muestra si hay huérfanas.

  Verificar en local, con una imagen sin post fechada hace dos días y otra reciente, que solo se borra la primera.

## 7. Cierre

- [x] 7.1 Pasar `pnpm check` (lint, typecheck, tests y build) y comprobar que el JS inicial de `/` no crece respecto a main.
- [x] 7.2 Recorrer con Playwright en escritorio y móvil las secciones Categories y Users, la cola con autor y la limpieza. Comprobar el cursor en los botones nuevos y que no hay errores en consola, y después dejar la BD local reseteada.
- [x] 7.3 Actualizar `docs/PLAN-REDISENO.md` (Fase 6 ✅, con el resumen de la 6b) y verificar que refleja lo entregado.

## Workflow follow-up

- Propietario: `pnpm db:push`. El email queda desactivado por decisión del propietario (2026-12-04): `notify-admin` está en el repo pero sin secrets ni desplegar.
- Archivar el cambio (`/opsx:archive`) cuando la PR esté aprobada o fusionada.
