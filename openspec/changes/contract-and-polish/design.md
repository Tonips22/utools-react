# Design

## Context

- **BD.** Las columnas en español se traducen al modelo en inglés en:
  - `features/catalog/api.ts` (catálogo público, por REST sin supabase-js).
  - `lib/db.ts` (resto de la app).
  - `supabase/functions/notify-admin`.

  Dependen de esos nombres:
  - **Funciones:** `enforce_post_rules`, `register_click`, `admin_list_users`, `admin_orphan_images` y `search_posts` (sin uso).
  - **Políticas:** las de `posts` y `post_categories`.
  - **Columna generada:** `url_key`.
  - **Otros:** `seed.sql` y los 4 tests pgTAP.
- **Storage.** Tiene parejas redundantes: `Allow authenticated delete` / `Allow authenticated select` (carpeta propia, nombres por defecto de Studio) junto a `post_images_*`. `profiles` conserva políticas de insert, update y delete para el propio usuario que la app no usa: el trigger crea el perfil y `protect_profile_admin_flag` anula cualquier cambio de rol.
- **Portada.** Medida en local (ver la spec `performance-budget`):
  - JS inicial 122,7 KB gzip: React 65,8, React Router 13,4, TanStack Query 10,0, sonner + store de auth 11,5 y app 19,4.
  - LCP 3,3 s en frío. Los primeros 1,56 s corresponden al título, y el LCP final (3,4 s) es la imagen de la primera tarjeta.
  - La consulta del catálogo empieza a 1,59 s, cuando ya se ha ejecutado todo el JS. Las fuentes las descubre el CSS (0,9–1,7 s).
  - CLS 0,015. Peor interacción 88–96 ms.
- **Build.** `@vitejs/plugin-react-swc` con Vite 8 (Rolldown).

## Goals / Non-Goals

**Goals:**
- Un único despliegue con la BD y la app cambiando de nombres a la vez, con un corte de 1–2 min como máximo y un procedimiento escrito.
- Cumplir el presupuesto sin quitar dependencias de la portada.

**Non-Goals:**
- Compatibilidad hacia atrás de la API con nombres en español (vistas o alias): no hay otros clientes.
- Cambiar React Router o TanStack Query.

## Decisions

### 1. Migración *contract* en un solo paso
- **`alter table … rename column`.** Postgres actualiza solo las políticas, los índices, las restricciones `check`, las claves foráneas y la columna generada `url_key`. Lo que guarda texto se recrea con `create or replace` en la misma migración:
  - `enforce_post_rules`.
  - `register_click`.
  - `admin_list_users`.
  - `admin_orphan_images`.
- **Se renombran restricciones e índices** con nombre en español: `posts_titulo_length`, `posts_descripcion_length`, `posts_enlace_http`, `posts_estado_check`, `posts_estado_idx`, `posts_usuario_id_idx`, `posts_usuario_id_fkey`, `categories_nombre_key`, `categories_nombre_length`.
- **Se borra** `drop function search_posts`.
- **Storage:** se renombran las dos políticas por defecto a `post_images_select_own_folder` / `post_images_delete_own_folder`, sin cambiar sus condiciones.
- **`profiles`:** se borran las políticas de insert, update y delete del propio usuario y se revocan esos permisos a `authenticated`. Se mantiene el `select` propio y el del admin.
- **Alternativa descartada:** *expand/contract* con columnas duplicadas y triggers de sincronización. Evita el corte, pero duplica la complejidad para una app con un solo cliente.
- **Despliegue:**
  1. Fusionar la PR; Vercel empieza a construir.
  2. Lanzar `pnpm db:push` en seguida.
  3. Durante 1–2 min, la app vieja falla al pedir el catálogo: se ve el estado de error con "Retry", y la copia en `localStorage` sigue pintando a quien ya la tenía.
  4. Una pestaña abierta desde antes puede fallar en acciones con sesión hasta recargar. Se acepta.

### 2. Traducción en el front
- Se quita el mapeo de columnas en `api.ts` y `lib/db.ts` donde ya no hace falta (`title: row.title`).
- El modelo en inglés no cambia, así que los componentes no se tocan.
- Se regenera `database.types.ts` y el typecheck señala cualquier uso olvidado.

### 3. Avisos, analítica y cursor fuera del arranque
- **Avisos:** `lib/toast.ts` mantiene su API, pero importa `sonner` con `import()` en el primer aviso.
  - El `<Toaster>` se monta en un componente `LazyToaster` que se activa con la primera llamada (un pequeño store sin dependencias).
  - Los avisos pedidos mientras carga se encolan y salen en orden.
- **Analítica y cursor:** `<Analytics>` y `<Cursor>` se montan con `lazy()` tras `requestIdleCallback` (con `setTimeout` de respaldo). El cursor además solo se carga con `pointer: fine`.
- **Ahorro estimado:** ~11 KB gzip (sonner ~10 KB, analytics ~1 KB y cursor ~1,3 KB).

### 4. Catálogo en paralelo al JS
- `src/prefetch.ts` es una **entrada aparte del build** (`rolldownOptions.input`). Un plugin de Vite (`earlyLoad`) la inyecta la primera en `<head>` con `type="module" async`.
  - Si fuera otro `<script>` en `index.html`, Vite lo fusionaría con `main.tsx` y esperaría a todo el JS.
  - Sin `async`, los scripts diferidos esperan a que cargue el CSS: medido, la petición salía a los 819 ms en vez de a los 393 ms.
- **Sin imports en tiempo de ejecución.** Cualquier módulo compartido con la app acababa en otro chunk que competía por la red con React (la petición salía a los 998 ms).
  - Por eso repite tres constantes: las rutas REST, la clave de la caché y los 5 min.
  - `prefetch.test.ts` comprueba que coinciden con `catalogRequest.ts` y `cache.ts`.
- Lanza las dos peticiones del catálogo y deja las promesas en `window.__catalogPrefetch`, solo si no hay copia local de menos de 5 min.
- `fetchCatalog` las usa la primera vez y las borra.
- **Alternativa descartada:** `<link rel="preload" as="fetch">`. Exige poner la `apikey` en la URL y que la petición coincida exactamente; es frágil.

### 5. Fuentes e imágenes
- **Precarga:** el mismo plugin añade `<link rel="preload" as="font">` para Inder 400 latin e Inter variable latin, con sus nombres finales con hash.
- **Inter solo en latín:** se declara en `src/styles/fonts.css` con los subconjuntos `latin` y `latin-ext`, en vez de importar `@fontsource-variable/inter` entero.
  - Un acento combinado (U+0301) en algún post activaba la descarga del subconjunto cirílico justo mientras llegaba la imagen principal.
  - Los caracteres no latinos se pintan con la fuente del sistema.
- **Imágenes:** solo se piden ya y con prioridad alta las de la primera fila de la cuadrícula, según los mismos cortes que la rejilla: 1 en móvil y hasta 4 en escritorio.
  - Las tarjetas ya usaban la miniatura cuando existe.
  - **Descartado `srcset`:** en un móvil de 412 px con DPR 1,75 el navegador elegiría la imagen de 800 px, más pesada que la miniatura actual.
- **Diferidos para no superar 110 KB:** el menú de la cuenta (solo con sesión), la vista de lista y los estados vacío y de error.

### 5 bis. Medida comparable con producción
- La API local de Supabase no comprime y la de producción sí: el catálogo pesa 87 KB en local frente a ~33 KB con gzip.
- `pnpm perf` pone delante de la API local un proxy en Node que comprime con gzip las respuestas de texto, igual que producción. Sin él, el LCP en frío medido salía ~0,2 s peor que el real.
- **Imágenes:** las del seed viven en el Storage de producción, otro dominio. En el laboratorio obligaban a abrir una conexión nueva (DNS + TCP + TLS, ~450 ms con 150 ms de latencia) justo antes de la imagen del LCP. En producción, la API y el Storage comparten dominio y esa conexión ya está abierta.
  - El proxy reescribe esas URLs a su propio origen y pide las imágenes al Storage público de producción, solo en lectura.

### 6. React Compiler, con medida
1. Medir JS inicial, LCP y peor interacción con el script de medida (se guarda en `scripts/perf.mjs` para repetirlo).
2. Cambiar a `@vitejs/plugin-react` con `babel-plugin-react-compiler` (`target: '19'`).
3. Volver a medir.
4. Quedarse con el compilador solo si la peor interacción baja de forma apreciable (≥ 10 ms o ≥ 10 %) y el JS inicial sigue ≤ 110 KB. Si no, se revierte y se anota el resultado en el plan.

- Riesgo de comportamiento: el lint actual (`eslint-plugin-react-hooks` 7, con reglas del compilador) ya pasa, así que no se esperan avisos de bailout.

### 7. Revisión de seguridad
- **`supabase db lint`** (local) y una consulta pgTAP nueva (`security.test.sql`) que compruebe:
  - `search_path` fijo en todas las `security definer`.
  - Que ninguna función de admin es ejecutable por `anon`.
  - Que `profiles` no admite insert, update ni delete del cliente.
  - Que anon no escribe en ninguna tabla.
- **Repaso de las Edge Functions:** sesión obligatoria y CORS. Siguen validando el token; `*` en CORS se acepta porque sin token no hacen nada.
- **CSP de `vercel.json`:**
  - Comprobar que no hay violaciones con analytics (`/_vercel/insights`, mismo origen) ni con los avatares de los proveedores (`img-src https:`).
  - Añadir `X-Frame-Options: DENY` como respaldo de `frame-ancestors`.
- **El propietario revisa el Security Advisor** del panel de Supabase en producción; los avisos que salgan se añaden como tareas.

### 8. Docs
- **Privacidad y Términos:** se reescriben los apartados afectados según la spec `legal-info`, manteniendo la estructura y el estilo actuales, con "Last updated" visible.
- **README:**
  - Modelo de datos en inglés.
  - Cómo medir el rendimiento.
  - Estado de `notify-admin`: en el repo, sin desplegar.

## Risks / Trade-offs

- **Corte durante el despliegue.** → Procedimiento en el README y en la PR. El estado de error ya ofrece "Retry". Ventana de 1–2 min.
- **Olvidar un nombre en español** en SQL dinámico o en el seed. → Regenerar tipos, buscar los nombres antiguos en todo el repo como paso de verificación y pasar los tests pgTAP.
- **La medición local no es Lighthouse real.** → Condiciones fijas y documentadas. El propietario puede pasar PageSpeed Insights en producción tras desplegar.
- **`prefetch.ts` y la sesión.** Las peticiones del catálogo son anónimas, igual que hoy, así que no hay diferencia con o sin sesión.
- **El compilador de React puede añadir KB** (cachés de memo en cada componente). → Decisión por medida (punto 6).
- **Quitar políticas de `profiles`** podría romper algo no detectado. → La búsqueda en el código solo encuentra un `select` en `authStore`. Los tests cubren el alta (trigger) y el borrado de cuenta (RPC, en cascada).

## Migration Plan

1. Migración `contract` con su test en `data_model.test.sql`, `security.test.sql` y los demás tests adaptados.
2. **Producción (propietario):** fusionar la PR y ejecutar `pnpm db:push` inmediatamente. Comprobar `/` y `/admin`.
3. **Vuelta atrás:** una migración inversa con los `rename` al revés y las funciones anteriores, más revertir el front. Se deja escrita en `docs/` como plantilla, no se aplica.
