# Proposal

## Why

Moderar hoy significa entrar en Supabase Studio y editar filas a mano: no hay forma de ver qué está pendiente, aprobar, rechazar con un motivo (que la Fase 4 ya enseña al autor), marcar destacados ni borrar desde la app. `/admin` es un marcador de posición. Además, los 157 posts publicados no tienen favicon ni miniatura (decidido en la Fase 4: se rellenan desde el panel).

Es la primera de dos partes de la Fase 6. La segunda (6b) trae categorías, usuarios y roles, y el email al admin.

## What Changes

- **Panel `/admin` con pestañas** (rutas anidadas, preparadas para las de 6b):
  - `/admin`: cola de moderación.
  - `/admin/posts`: todos los posts.
- **Cola de moderación:**
  - Pendientes de más antiguo a más reciente, cada uno con su tarjeta (imagen, título, descripción, dominio, categorías, fecha) y un enlace para comprobar la web.
  - Acciones: **Aprobar**, **Rechazar** con motivo (motivos rápidos o texto libre) y **Editar** antes de aprobar (`/submit/:id`).
  - Atajos: `A` aprobar, `R` rechazar, `E` editar, `J`/`K` moverse entre pendientes.
  - Respuesta instantánea: el post sale de la cola al momento y vuelve si falla.
- **Posts:**
  - Lista de todos los posts con búsqueda, filtros por estado y categoría, y orden por fecha, clics o título.
  - Por post: estado, clics, destacado (alternar con un clic), abrir, editar, cambiar estado (publicar, pasar a pendiente, rechazar con motivo) y borrar con confirmación.
- **Relleno de favicons y miniaturas:**
  - En `/admin/posts`, un aviso con el número de posts sin favicon o miniatura y un botón para rellenarlos.
  - Se hace en el navegador con la función `fetch-metadata` y el optimizador de `/submit`, con progreso, se puede parar, y al final se ven los que fallaron para reintentar.
- **Contador de pendientes** en el header (punto sobre el avatar) y en el menú ("Admin · 3"), solo para el admin.

## Capabilities

### New Capabilities
- `admin-moderation`: panel de admin; cola de moderación (aprobar, rechazar con motivo, editar, atajos), gestión de todos los posts (estado, destacado, borrar), relleno de favicons y miniaturas, y contador de pendientes.

### Modified Capabilities

## Impact

- **Código nuevo:** `src/features/admin/*`: layout, cola, lista de posts, diálogo de rechazo, relleno de imágenes y su API.
- **Código modificado:**
  - `src/app/App.tsx` (rutas anidadas de `/admin`).
  - `src/layout/Header.tsx` (contador).
  - `src/lib/db.ts` (consultas y acciones de admin).
  - `SubmitForm`: al guardar como admin un post que no es suyo, vuelve a `/admin`.
- **BD:** sin cambios. Las políticas de admin (ver, editar y borrar cualquier post) y el trigger que registra `reviewed_by`/`reviewed_at`/`published_at` y limpia el motivo ya existen y tienen tests.
- **Despliegue:** nada nuevo. El relleno usa `fetch-metadata`, que ya está en producción.
- **Rendimiento:** todo va en el chunk diferido de `/admin`. Para los usuarios normales no cambia nada: el contador solo se pide con perfil de admin.
