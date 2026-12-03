# Design

## Context

Ver proposal.md (Why).

Estado actual:
- `PostForm.jsx` (JS heredado) se abre en un modal desde "My posts".
- Ya optimiza imágenes en el navegador (`lib/images.ts`: canvas → WebP/JPEG ≤ 200 KB) y sube a `post-images/<userId>/<uuid>.<ext>`.
- La BD (Fase 1) ya tiene:
  - Columnas `favicon`, `thumbnail` y `url_key`, con índice único.
  - Trigger que fuerza `pending` a los no-admin, el límite de 5 pendientes y la vuelta a revisión al editar.
  - Máximo 3 categorías.
- La app carga todo el catálogo publicado en memoria (`useCatalog`).
- Bucket `post-images`: público, 200 KiB, `image/webp` e `image/jpeg`.

## Goals / Non-Goals

**Goals:**
- Pegar una URL y tener la tarjeta casi lista en unos 2 s.
- Ningún contenido de terceros servido en caliente: todo pasa a nuestro Storage.
- La función de metadatos no puede usarse como proxy abierto ni para alcanzar la red interna.
- Reutilizar la tarjeta del explorador (`PostCard`) para la vista previa.

**Non-Goals:**
- Rediseñar "My posts" y el perfil (Fase 5); solo cambian sus botones.
- La cola de moderación (Fase 6).
- Capturas de pantalla automáticas de webs sin imagen OG.

## Decisions

### Edge Function `fetch-metadata` con dos modos
- `POST { url }` devuelve un JSON con `{ url, title, description, image, favicon }`.
- `POST { image: url }` devuelve los bytes de la imagen, con su `content-type`.
- Autenticación: la función valida el token contra Auth (`GET /auth/v1/user`), así que la clave anónima no pasa. `verify_jwt = false` en `config.toml`, porque la verificación de la pasarela no funciona igual con las claves legacy (prod) y las nuevas *publishable* (local).
- **Alternativas descartadas:**
  - Optimizar en la función: Deno no tiene canvas, y las librerías wasm de imagen pesan y son lentas en frío.
  - Servicios externos (microlink, Google s2): dependencia de terceros, límites, y filtrarían las URLs que se consultan.

### Parser y utilidades puras en `supabase/functions/_shared/`
- `metadata.ts` (extraer las meta del HTML con regex tolerantes, decodificar entidades y resolver URLs) y `net.ts` (detectar IPs privadas y validar URLs).
- No usan APIs de Deno, así que Vitest los prueba directamente.
- No se añade un parser DOM: el `<head>` se procesa con regex sobre los primeros 1 MB, lo que basta para las meta.

### SSRF
- Por cada salto (máximo 3, `redirect: "manual"`):
  1. Validar el esquema y el puerto.
  2. Si el host es una IP literal, comprobarla.
  3. Si no, resolver A/AAAA con `Deno.resolveDns` y rechazar si alguna dirección es privada, de loopback, link-local, CGNAT, multicast o reservada.
- `AbortSignal.timeout(5000)` y lectura en streaming con límite de bytes.
- **Comprobado en local (edge-runtime de la CLI 2.122):** `Deno.resolveDns` funciona. Un dominio que resuelve a una IP privada (`10.0.0.5.nip.io`) se rechaza. Tras desplegar se repite la prueba en producción; si fallara, se cambia a `node:dns/promises`.
- **Riesgo residual:** DNS rebinding entre la resolución y la conexión. Se mitiga con la comprobación por salto, y lo acotan el timeout y que la función no tiene credenciales internas que filtrar.

### Imágenes
- `lib/images.ts` pasa a una función genérica `optimizeImage(source, { maxSize, targetBytes })`.
- Desde una imagen se generan la principal (800 px) y la miniatura (400 px).
- El favicon se genera a 64 px. Los favicons SVG se rasterizan con un elemento `<img>`, porque `createImageBitmap` no acepta SVG.
- Se mantienen WebP y el fallback a JPEG, así que el bucket no cambia.
- Al borrar un post se borran sus tres archivos (`deletePostCascade`).

### Duplicados
- `urlKey()` en TS replica `public.url_key()` de la BD y tiene un test con los mismos casos.
- Se compara contra el catálogo publicado que ya está en memoria, sin peticiones extra.
- Los pendientes de otros no son visibles por RLS. Ahí manda el índice único de la BD, y `friendlyDbError` (23505) muestra el mismo aviso.

### Formulario
- Página `/submit[/:id]` con carga diferida (no afecta al JS inicial). Estado local con `useReducer`.
- Cada campo recuerda si lo ha tocado el usuario (`dirty`), para no pisarlo con el autocompletado.
- El autocompletado se lanza al pegar o con un debounce de 600 ms sobre una URL válida. Una respuesta obsoleta se descarta comparándola con la URL actual.
- Las categorías se eligen con chips seleccionables (máximo 3) y un filtro de texto.
- Vista previa: `PostCard` con un `CatalogPost` construido desde el formulario y las URLs locales (`blob:`) de las imágenes.

### Orden de guardado (sin huérfanos)
1. Subir las imágenes nuevas (principal, miniatura y favicon).
2. Insertar o actualizar el post y sus categorías.
3. Si falla, borrar lo recién subido.
4. Si sale bien y se sustituyeron imágenes, borrar las anteriores.
5. Invalidar `["catalog"]` si el post queda publicado.

### Puntos de entrada
- Botón "+ Add tool" en el header (solo con sesión), con el estilo `primary`.
- "Add tool" en el menú de cuenta.
- "My posts" navega a `/submit` y a `/submit/:id` en lugar de abrir el modal.

### Relleno opcional de los posts existentes
- `scripts/backfill-metadata.mjs` recorre los posts sin `favicon`/`thumbnail`, usa la función para obtener el favicon y la imagen y los sube.
- No usa canvas: se ejecuta con Node y `sharp` como dependencia temporal, o desde una página de admin en la Fase 6.
- Necesita la service key y escribe en producción. **Solo con permiso explícito; se decide al final.**

## Risks / Trade-offs

- **[Webs que bloquean bots o renderizan en el cliente sin meta]** → Aviso no bloqueante y relleno manual. El User-Agent identifica la app de forma genérica.
- **[Peso de los PNG de favicons]** → Se reencodean a WebP de 64 px (unos 2–4 KB).
- **[Uso abusivo de la función como proxy de imágenes]** → Requiere sesión, solo acepta tipos de imagen y tiene un límite de 5 MB.
