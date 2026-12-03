# Tasks

## 1. Datos

- [x] 1.1 `lib/db.ts`: `getAllPostsForAdmin`, `setPostStatus`, `setFeatured` y `updatePostImages` (`getPendingCount` va en `features/admin/pendingCount.ts`, ligero, porque lo usa el Header). Verificar con `pnpm typecheck`.
- [x] 1.2 `features/admin/useAdminPosts.ts`: query compartida y mutaciones optimistas con invalidación de `["admin"]` y `["catalog"]`.

## 2. Panel

- [x] 2.1 Rutas anidadas `/admin` (`AdminLayout` con pestañas Queue / Posts) en un chunk diferido. Verificar que un usuario normal no entra.
- [x] 2.2 `ModerationQueue`:
  - Tarjetas, aprobar, rechazar y editar.
  - Selección con `J`/`K` y atajos `A`/`R`/`E` (ignorados en inputs y diálogos).
  - Estado vacío.
- [x] 2.3 `RejectDialog` con motivos rápidos y texto (máx. 500).
- [x] 2.4 `AdminPosts`:
  - Búsqueda, filtros y orden en la URL.
  - Tabla en escritorio y filas en móvil.
  - Destacado, cambio de estado, abrir, editar y borrar.
  - "Show more".
- [x] 2.5 Contador de pendientes en el Header (avatar y menú), solo para el admin.
- [x] 2.6 `SubmitForm`: el admin que edita un post ajeno vuelve al panel.

## 3. Relleno de imágenes

- [x] 3.1 `features/admin/backfill.ts`:
  - Orquestación con concurrencia, cancelación y progreso.
  - Test con dependencias falsas: éxito, fallo parcial y cancelación.
- [x] 3.2 UI en `/admin/posts`: aviso con el número de posts sin imágenes, progreso, parar y reintentar fallidos. Verificar en local con los posts del seed (necesita `supabase functions serve`).

## 4. Cierre

- [x] 4.1 Verificar en el navegador:
  - Moderar con ratón y teclado.
  - Rechazar → el autor ve el motivo en `/submit/:id`.
  - Aprobar → aparece en `/`.
  - Destacar → estrella en el explorador.
  - Móvil (375 px) y sin errores de consola.
- [x] 4.2 `pnpm check` y `pnpm db:test` en verde. JS inicial ≈ 123 KB gzip (+1,4 KB por el contador del header).
- [x] 4.3 Actualizar `docs/PLAN-REDISENO.md` (Fase 6a).

## Workflow follow-up

- **Tras fusionar, el propietario:** ejecutar el relleno en producción desde `/admin/posts`.
- **Tras la revisión:** `/openspec-archive-change admin-moderation`.
- **Siguiente:** propuesta de 6b (categorías, usuarios y roles, email).
