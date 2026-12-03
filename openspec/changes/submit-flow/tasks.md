# Tasks

## 1. Metadatos (Edge Function)

- [x] 1.1 `supabase/functions/_shared/net.ts`: validar URL (esquema y puerto) y detectar IPs privadas/reservadas (v4 y v6). Tests en Vitest con casos públicos, privados, IPv6 y IPv4 mapeadas.
- [x] 1.2 `supabase/functions/_shared/metadata.ts`: extraer title, description, image y favicon del HTML con fallbacks, entidades y URLs relativas. Tests con HTML de ejemplo.
- [x] 1.3 `supabase/functions/fetch-metadata/index.ts`:
  - Modos `url` e `image`.
  - Comprobación de que el token es de un usuario.
  - Redirecciones manuales con validación por salto, timeout de 5 s y límites de 1 MB y 5 MB.
  - CORS.
  - Verificar en local con `supabase start`: OK con web pública; 401 sin sesión; error con `127.0.0.1` y con una redirección a una IP privada.
- [x] 1.4 Confirmar que `Deno.resolveDns` funciona en el runtime local (si no, `node:dns`). Dejarlo anotado en `design.md`.

## 2. Imágenes y datos

- [x] 2.1 `lib/images.ts`: optimización parametrizable (800 px, 400 px y favicon de 64 px) y rasterizado de SVG. Verificar con imágenes reales en el navegador.
- [x] 2.2 `lib/urlKey.ts`, réplica de `public.url_key()`. Test con los mismos casos que el test de pgTAP.
- [x] 2.3 `lib/db.ts`:
  - Crear/editar con `favicon` y `thumbnail`.
  - `deletePostCascade` borra los 3 archivos.
  - Llamada a la función de metadatos con el token.
  - Verificar con `pnpm typecheck` y en el navegador.

## 3. Formulario

- [x] 3.1 `features/submit/SubmitPage.tsx` en `/submit` y `/submit/:id`, con carga diferida y `RequireAuth` (vuelve a la página tras el login). Con un post ajeno o inexistente, muestra el mensaje. Verificar las tres rutas.
- [x] 3.2 Formulario TS:
  - URL con autocompletado (sin pisar campos tocados) y aviso de duplicado.
  - Título y descripción con contador.
  - Categorías (máximo 3, filtrables).
  - Imagen (OG, subir, arrastrar o pegar del portapapeles) con el peso optimizado.
  - Motivo de rechazo visible al editar.
  - Errores junto a cada campo.
- [x] 3.3 Vista previa en vivo con `PostCard`.
- [x] 3.4 Guardado en orden seguro, con mensajes según el rol (publicado o pendiente) y el límite de 5 pendientes. Invalidar el catálogo. Verificar en local:
  - Usuario dev: queda pendiente.
  - Admin dev: aparece publicado en `/`.
  - Duplicado: aviso.
  - Editar un post rechazado: vuelve a pendiente.
  - Las imágenes se borran si falla.
- [x] 3.5 Puntos de entrada: "+ Add tool" en el header y el menú, y "My posts" navega a `/submit`. Borrar `PostForm.jsx` y el modal. Verificar que no queda código muerto (`pnpm lint`).

## 4. Cierre

- [x] 4.1 `pnpm check` y `pnpm db:test` en verde. El JS inicial no crece (`/submit` va en su propio chunk).
- [x] 4.2 Actualizar `docs/PLAN-REDISENO.md` (Fase 4) y el README (cómo probar la función en local).

## Workflow follow-up

- **Con permiso del propietario:**
  - `supabase functions deploy fetch-metadata` a producción.
  - Decidir si se ejecuta el relleno de favicons y miniaturas de los posts existentes.
- **Tras la revisión:** `/openspec-archive-change submit-flow`.
