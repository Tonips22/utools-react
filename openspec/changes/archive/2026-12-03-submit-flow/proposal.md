# Proposal

## Why

Añadir un recurso hoy obliga a rellenarlo todo a mano: título, descripción, imagen y categorías. Casi toda esa información ya está en la propia web (Open Graph y favicon). Además, el formulario vive en un modal heredado en JS, no avisa de duplicados hasta que falla la BD y no muestra cómo quedará la tarjeta. Es el flujo que más fricción tiene y el siguiente paso natural tras el explorador.

## What Changes

- **Nuevas páginas** `/submit` (crear) y `/submit/:id` (editar). Sustituyen al modal de "My posts".
- **Pegar la URL rellena el formulario.** Una Edge Function `fetch-metadata` devuelve título, descripción, imagen OG y favicon:
  - Solo para usuarios con sesión.
  - Con protección SSRF, timeout y límites de tamaño.
- **Imagen OG y favicon:** se descargan a través de la misma función, se optimizan en el navegador y se suben a nuestro Storage, sin hotlinking. Se generan tres archivos:
  - Imagen de 800 px.
  - Miniatura de 400 px (`thumbnail`).
  - Favicon de 64 px (`favicon`).
- **Se puede seguir subiendo o arrastrando una imagen propia,** que sustituye a la OG.
- **Aviso de duplicado al pegar una URL** que ya está en el catálogo, con enlace al existente.
- **Categorías:** selector con un máximo de 3, buscable.
- **Vista previa en vivo** con la misma tarjeta del explorador.
- **Rol:**
  - El admin publica directamente.
  - El usuario envía a revisión, y se le avisa del límite de 5 pendientes.
- **Editar un post rechazado** muestra el motivo, y al guardar vuelve a revisión.
- **Puntos de entrada:**
  - Botón "+ Add tool" junto al avatar, solo con sesión.
  - "Add tool" en el menú de cuenta.
  - Los botones de "My posts".
- `PostForm.jsx` se reescribe en TypeScript y desaparece el modal.
- **Opcional, con permiso explícito:** script para rellenar favicon y miniatura de los posts ya publicados en producción.

## Capabilities

### New Capabilities
- `post-submission`: crear y editar recursos desde la app (formulario, validación, duplicados, vista previa, imágenes, roles y estados).
- `link-metadata`: obtener de forma segura los metadatos de una URL externa (título, descripción, imagen y favicon) para autocompletar.

### Modified Capabilities

## Impact

- **Código nuevo:**
  - `src/features/submit/*`: página, formulario TS y vista previa.
  - `supabase/functions/fetch-metadata/` y `supabase/functions/_shared/`: parser HTML y utilidades de URL, puras y testeables.
- **Código modificado:**
  - `src/lib/images.ts`: varios tamaños.
  - `src/lib/db.ts`.
  - `src/app/App.tsx`: rutas.
  - `src/layout/Header.tsx`.
  - `features/account/*`: los botones navegan a `/submit`.
- **BD:**
  - Sin cambios de esquema; ya existen `favicon`, `thumbnail` y `url_key`.
  - Posible ajuste de los tipos MIME del bucket si hace falta PNG para el favicon.
- **Despliegue:** la Edge Function se despliega a producción con `supabase functions deploy fetch-metadata`. **Solo con permiso del propietario.**
- **CSP:** sin cambios. `connect-src` ya permite `*.supabase.co` y las imágenes vienen de nuestro Storage.
