# Utools 4.0 · Auditoría y plan de rediseño

> Fecha: 2026-12-01 · Dominio objetivo: `utools.tonigt.dev`
> Concepto: **un directorio personal de enlaces, ultrarrápido y sin adornos.** Buscar → filtrar → abrir. Todo lo demás (login, aportar, moderar) es secundario y debe estorbar lo mínimo.

---

## 1. Auditoría del estado actual

### 1.1 Producto / concepto
| Hallazgo | Impacto |
|---|---|
| `/` es una landing de marketing ("Get Started Free", "24/7", "100+ resources") y el buscador vive en `/search`. Para un uso personal, la landing es un clic extra en cada visita. | Alto (UX) |
| Las categorías están **duplicadas**: en la BD (`categories`) y hardcodeadas en `Home.jsx` con iconos y descripciones. Ya no coinciden. | Medio |
| Filtro de categorías con lógica **AND**: `icons + colors` → 0 resultados. Para descubrir herramientas es más natural OR o selección única. | Medio |
| Solo se puede ordenar alfabéticamente. No hay noción de relevancia ni de "nuevo". | Medio |
| `/dashboard` reparte en 3 pantallas (My Posts, Profile, Admin) lo que cabe en una. Profile muestra datos inútiles (Account ID, last sign-in). | Medio |
| Admin: solo un texto de bienvenida. Comprueba `profile.role` (no existe; es `is_admin`) y redirige a `/login` mientras el perfil carga. | Alto |
| Crear un post exige rellenar todo a mano (título, descripción, imagen) cuando casi todo se puede sacar de la propia URL (og:title, og:description, og:image). | Alto (flujo) |
| No hay detección de duplicados (dos posts con la misma URL). | Bajo |

### 1.2 Datos (157 publicados, 1 pendiente)
Reparto actual por categoría: Components 56 · Images 37 · Design 36 · Icons 25 · Animations 22 · Mockups 15 · Typography 14 · API 11 · Videos 8 · Deployment 7 · Optimization 6 · Learning 6 · Hosting 5 · Colors 5.

Problemas de calidad de datos detectados:
- **Uicons** apunta a `heroicons.com` (mismo enlace que Hero Icons).
- **Kaikei** → el sitio es **Haikei**.
- Títulos con espacio final: `Pexels `, `Squish `, `Squoosh `, `Unsplash `, `Vercel `, `Phosphor `.
- Categorías mal asignadas: Vitest/Postman/Bruno en "API" (son dev tools), crontab guru en "Design", Resend y TradingView en "Components", Auth.js en "API", Alpine.js/Swiper/Lenis en "Components" (son librerías).
- "Hosting" y "Deployment" se solapan casi al 100 %.
- "Components" mezcla kits de UI copy-paste con librerías npm.

### 1.3 Base de datos y flujo de desarrollo
| Hallazgo | Impacto |
|---|---|
| **El esquema no está en el repo.** Solo existen las 3 migraciones que añadimos; tablas, FKs, la tabla `profiles` y el trigger de alta de usuario viven solo en producción. No se puede recrear la BD desde cero. | Alto |
| Las migraciones se aplican copiando SQL al SQL Editor a mano; no hay registro de qué se aplicó. | Alto |
| Sin entorno local ni staging: cada cambio de BD se prueba en producción. | Alto |
| Columnas en español (`titulo`, `enlace`, `estado`, `usuario_id`, `nombre`) y UI en inglés. `estado` es texto libre, no enum. | Medio |
| `post_categories` sin `on delete cascade` (por eso `deletePostCascade` borra en 3 pasos desde el cliente). | Bajo |
| No hay `updated_at`, `reviewed_at`, motivo de rechazo, slug de categoría, orden ni icono de categoría. | Medio |
| Sin tipos generados: el frontend adivina la forma de los datos. Mezcla de `.jsx`, `.tsx` y `.ts`. | Medio |

### 1.4 Rendimiento (build actual, gzip)
| Chunk | gzip |
|---|---|
| react + react-dom | 68 KB |
| supabase-js | 57 KB |
| index (app shell) | 15 KB |
| router | 14 KB |
| react-icons (`fa`, `lu`, `si`…) | ~14 KB repartidos |
| **Carga inicial de `/`** | **≈ 165 KB** |

- `supabase-js` (57 KB) se carga en todas las páginas porque `authStore` se importa en el Header aunque el visitante no tenga sesión.
- Efectos costosos en cada frame: cursor personalizado (`Cursor.jsx`, MutationObserver sobre todo el `body`), `GradientText` animado, 4 `radial-gradient` con `background-attachment: fixed` (repinta en cada scroll), `hover:scale` en todas las tarjetas.
- Dos familias tipográficas (Inder + Inter Variable).
- Cada búsqueda/filtro es un viaje a Supabase. Con 157 posts (≈ 15 KB gzip de JSON), traer el catálogo entero una vez y filtrar en memoria es **instantáneo** y más simple.
- `ScrollToButton` arrastra 17 KB solo por un icono de `react-icons/lu`.

### 1.5 Seguridad
| Hallazgo | Impacto |
|---|---|
| ✅ Ya hecho: RLS endurecida, `is_admin()`, triggers, bucket limitado, `safeUrl`. | — |
| `vercel.json` sin cabeceras de seguridad (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`). | Medio |
| JSON-LD de `index.html` declara un `aggregateRating` 5★ falso → incumple las políticas de Google. | Bajo |
| Sin límite de posts pendientes por usuario (spam). Sin límites de longitud en BD (`check (char_length(...))`). | Bajo |
| `public/_redirects` es de Netlify (no sirve en Vercel); `vercel.json` usa la sintaxis antigua `routes`. | Bajo |

### 1.6 SEO / dominio
Canonical, Open Graph, `sitemap.xml`, `robots.txt`, JSON-LD y README apuntan a `utools-agt.vercel.app`. Hay que moverlos a `utools.tonigt.dev`.

---

## 2. Decisiones de producto propuestas

### 2.1 Categorías (de 14 a 17)
| Nueva | Qué incluye | Origen |
|---|---|---|
| **AI** ⭐ nueva | Skills para agentes, servidores MCP, prompts, herramientas IA | nueva (lo que pediste) |
| **Components** | Kits de UI y bloques copy-paste (shadcn, Magic UI, Aceternity…) | se queda, adelgaza |
| **Libraries** ⭐ nueva | Librerías/frameworks npm (Swiper, Lenis, Alpine, DriverJS, Vaul, Typed.js…) | sale de Components (y el "frameworks" del TODO) |
| **Animations** | | igual |
| **Icons** | | igual |
| **Typography** | | igual |
| **Colors** | | igual |
| **Images** | Bancos de imágenes, ilustraciones, generadores de fondos | igual |
| **Videos** | | igual |
| **Mockups** | | igual |
| **Convert & Optimize** | Squoosh, VERT, SVGOMG, FreeConvert… | renombra *Optimization* |
| **Design** | Herramientas de diseño (Figma, Penpot, generadores CSS) | igual, sin cajón de sastre |
| **Inspiration** ⭐ nueva | Galerías (Godly, HTMLrev, layouts) | sale de Design |
| **Dev Tools** ⭐ nueva | Postman, Bruno, Vitest, crontab guru, Readme.so, favicon generators… (los "helpers" del TODO) | sale de API/Design |
| **APIs & Services** | APIs públicas y servicios (JSONPlaceholder, Resend, Auth.js…) | renombra *API* |
| **Hosting & Deploy** | | fusiona *Hosting* + *Deployment* |
| **Learning** | | igual |

Reglas: máximo 3 categorías por post (hoy "Crafting apps" tiene 6, lo que vacía de sentido el filtro); las categorías viven **solo** en la BD con `slug`, `icon`, `description`, `sort_order`. Si "AI" pasa de ~20 posts, se divide en *AI Skills* y *AI Tools*.

**Filtro:** selección de **una** categoría (chips) + buscador. Es lo más rápido de usar; el AND multi-categoría casi siempre devuelve 0. (Alternativa: multi-selección OR.)

### 2.2 Ordenación
- **Most relevant** (por defecto): `featured desc, click_count desc, title`.
- **Newest**: `published_at desc`.
- **A → Z** / **Z → A**.
- "Least relevant" no aporta nada al usuario → lo sustituyo por *Newest*.

Relevancia = **contador de clics** (`click_count`) que sube cuando alguien abre el enlace, vía RPC `register_click(post_id)` (security definer, solo posts publicados), con dedupe en el navegador (1 clic por post y día en `localStorage`). Más un booleano **`featured`** que solo el admin marca para fijar favoritos arriba. Como el uso es casi solo tuyo, el contador acaba reflejando *lo que más usas*, que es justo lo útil.

### 2.3 Rutas (de 10 a 7)
| Ruta | Contenido |
|---|---|
| `/` | Explorador: buscador + chips + orden + grid. **Es la app.** |
| `/login` | 3 botones (Google, GitHub, Twitch). |
| `/submit` y `/submit/:id` | Crear / editar post. |
| `/account` | Perfil (avatar, nombre, email, proveedor, fecha, contadores) + mis posts con estado + cerrar sesión. |
| `/admin` | Cola de moderación, todos los posts, categorías, usuarios. |
| `/privacy`, `/terms` | Estáticas (Google OAuth las exige). |

Se eliminan: landing de marketing, `/search` (redirige a `/`), `/dashboard/*` (redirige a `/account`), Parking, Cursor, AnimatedBg, GradientText.

---

## 3. Plan por fases

> Estrategia: **expand → switch → contract.** Como solo hay producción, toda migración de BD debe ser compatible con el frontend que ya está desplegado hasta que el nuevo se publique; lo destructivo (renombrar/borrar columnas) va al final.
> Rama de trabajo larga `redesign` con previews de Vercel; cada fase en un PR a esa rama.

### Fase 0 · Cimientos (S) ✅
**0.1 Dominio `utools.tonigt.dev`**
1. Vercel → Project → Domains → añadir `utools.tonigt.dev`.
2. En el DNS de `tonigt.dev`: `CNAME utools → cname.vercel-dns.com`.
3. En Vercel, `utools-agt.vercel.app` → redirección 308 al nuevo dominio.
4. Supabase → Auth → URL Configuration: *Site URL* `https://utools.tonigt.dev` y añadir `https://utools.tonigt.dev/**` a *Redirect URLs* (mantener localhost y previews de Vercel).
5. Google Cloud (pantalla de consentimiento OAuth): dominio autorizado `tonigt.dev`, homepage y URLs de privacidad/términos nuevas. GitHub y Twitch: actualizar *Homepage URL* (el callback sigue siendo el de Supabase, no cambia).
6. Actualizar canonical, OG, sitemap, robots, JSON-LD (quitando el rating falso) y README.

**0.2 Flujo de base de datos con Supabase CLI**
1. `pnpm add -D supabase` y `supabase init`.
2. `supabase link --project-ref <ref>` y `supabase db pull` → genera la **migración base** con el esquema real de producción (tablas, FKs, RLS, triggers, `profiles`, el trigger de alta de usuarios).
3. Marcar las 3 migraciones ya aplicadas con `supabase migration repair --status applied …`.
4. `supabase/seed.sql` con categorías + una muestra de posts.
5. Scripts en `package.json`:
   - `db:new` → `supabase migration new`
   - `db:start` / `db:reset` → BD local en Docker con migraciones + seed
   - `db:push` → aplica a producción solo lo que falte
   - `db:types` → genera `src/lib/database.types.ts`
6. Entorno local: `supabase start` (requiere Docker Desktop) + `.env.development.local` apuntando a `http://127.0.0.1:55321` (puertos 553xx para no chocar con sello/yatti). **Sin Docker:** segundo proyecto Supabase gratuito como *staging* y variables de *Preview* de Vercel apuntando a él.
7. (Opcional) GitHub Action que ejecuta `supabase db push` al mergear en `main`.

Resultado: cambiar la BD = `pnpm db:new x` → escribir SQL → `pnpm db:reset` (probar en local) → PR → `pnpm db:push`. Se acabó el SQL Editor.

### Fase 1 · Modelo de datos v2 — expand (M) ✅
Migración `20261201200729_data_model_v2.sql`, aditiva y compatible con el frontend actual (probada aplicándola sobre una copia de los datos de producción):
- Limpieza: borradas `auto_create_profiles` y `handle_new_user`; permisos mínimos (`anon` solo `SELECT`, sin `TRUNCATE`/`TRIGGER`/`REFERENCES`).
- Datos: títulos recortados, *Kaikei* → *Haikei*, URL de Uicons corregida, `'refused'` → `'rejected'`.
- `posts`: `created_at` a `timestamptz`, `updated_at` (solo cambia con el contenido, no con los clics), `published_at`, `reviewed_at`, `reviewed_by`, `rejection_reason`, `click_count`, `featured`, `favicon`, `thumbnail`, `url_key` (columna generada + índice único → sin duplicados).
- Checks: título 1–80, descripción ≤ 300, motivo ≤ 500; se valida `posts_enlace_http`.
- `categories`: `slug`, `icon` (nombre de Lucide), `description`, `sort_order`; las 17 definitivas. Recategorización en `docs/RECATEGORIZACION.md`.
- Triggers: máximo 3 categorías por post, máximo 5 pendientes por usuario, campos de moderación protegidos para no-admins, `reviewed_by`/`reviewed_at`/`published_at` automáticos cuando el admin cambia el estado. **No hace falta RPC `review_post`**: el admin hace un `update` normal y el trigger registra la revisión.
- RPC `register_click(post_id)` (anon y autenticados, solo posts publicados).
- Tabla `bookmarks` (favoritos) con RLS: cada uno solo ve y gestiona los suyos.
- Tests: `supabase/tests/database/data_model.test.sql` (21) + `security.test.sql` (12).
- **Movido a la Fase 7:** `estado` como enum y el renombrado de columnas a inglés (las políticas dependen de la columna; se hace todo junto cuando el frontend viejo ya no exista).
- **Movido a la Fase 6:** email al admin con posts pendientes (Database Webhook + Edge Function + Resend).

### Fase 2 · Arquitectura frontend (M) ✅
- Estructura: `src/app` (router + providers), `src/features/{catalog,auth,account,submit,admin}`, `src/ui`, `src/layout`, `src/lib`, `src/pages`. Alias único `@/`.
- TypeScript (`tsconfig` estricto + `pnpm typecheck` en CI) en todo lo nuevo. ~~Pendiente de pasar a TS: `features/account/*.jsx` (Fase 5) y `features/submit/PostForm.jsx` (Fase 4)~~ (hecho: ya no queda JSX).
- Catálogo (`features/catalog`): se descarga entero con `fetch` (sin supabase-js), se cachea en `localStorage` y se refresca en segundo plano (TanStack Query, `staleTime` 5 min). Búsqueda sin tildes en título + dominio + descripción, filtro de **una** categoría, orden *Most relevant / Newest / A→Z / Z→A*, scroll infinito por render (24 en 24) y registro de clics (1 por post y día). Modelo en inglés: la traducción de columnas vive solo en `features/catalog/api.ts`.
- Rutas: el explorador es `/`; `/search?…` redirige a `/?…`. Fuera la landing y el modo *Parking* (la variable `VITE_PARKING` de Vercel ya no se usa).
- Auth (`features/auth`): supabase-js solo se descarga si hay sesión guardada, al volver de OAuth o al entrar en `/login`. `<RequireAuth admin>` espera al perfil (arreglado el bug del admin).
- UI: se mantienen el hover de los botones (escala + halo con degradado, `Glow` en `ui/Button.tsx`), el cursor que sigue al ratón (reescrito sin MutationObserver ni re-renders) y el login con fondo animado. `ConfirmDialog` con `<dialog>` nativo, iconos de `lucide-react` + SVG propios para marcas. Fuera `GradientText`, `react-icons` y `tailwind-animations`.
- Login en local: Google/GitHub/Twitch no existen en el Supabase local; los botones se desactivan y se usan los usuarios de prueba (o `pnpm dev:remote`).
- Carga inicial de `/`: ≈ 115 KB gzip de JS (antes ≈ 165 KB). El resto es React (68 KB): se revisará en la Fase 7.

### Fase 3 · Rediseño del explorador (L) ✅
Hecha con OpenSpec (archivado en `openspec/changes/archive/2026-12-02-explorer-redesign/`; specs vivas en `openspec/specs/`) (propuesta, specs `catalog-explorer` y `visual-identity`, diseño y tareas). Variantes elegidas en un laboratorio temporal (`/lab`, ya borrado):
- Fondo de tonigt.dev: gradientes + grano SVG animado (opacidad 0.35), en capas fijas que no repintan al hacer scroll.
- Primera vista tipo buscador, de altura fija (sin saltos al filtrar). Sin logo ni header fijo: "Star on GitHub" y "Sign in" arriba a la derecha, que se van con el scroll. Categorías en pestañas tipo Google + "More" y escribiendo `#categoria`.
- Tarjetas "holo" en cuadrícula y filas tipo Google en lista (`?view=`, recordada en el navegador).
- Botones `primary/success/danger/neutral` (mismo hover con halo) y `hover-soft` para el resto.
- Cursor:
  - Reposo arriba a la derecha, con estela y respiración.
  - Morph magnético en botones: contorno blanco, o verde/rojo/gris en las acciones.
  - "Open ↗" en blanco en tarjetas y enlaces.
  - Barra y anillo centrados en la punta en inputs y filtros.
  - Ráfaga blanca al hacer clic.
- El texto del buscador vive en estado local (los cambios de URL de React Router van en transición y perdían letras al escribir rápido).
- Selector de orden propio y favicon nuevo (foto de tonigt.dev con aro degradado de Utools).
- JS inicial ≈ 122 KB gzip (+7 KB). Revisar en la Fase 7.

Plan original:
- **Layout**: header compacto y fijo (logo · buscador · "+ Add" · avatar/Sign in). Debajo, chips de categoría con contador y scroll horizontal, y selector de orden. Grid responsive.
- **Atajos de teclado**: `/` o `Ctrl+K` enfoca el buscador; `Esc` limpia.
- **Tarjeta compacta**: miniatura 16:9 (400 px, `srcset` con la de 800), favicon + dominio, título, descripción a 2 líneas, chips. Toda la tarjeta es el enlace; al abrir se registra el clic.
- Vista lista/grid opcional (la lista es muy rápida de escanear).
- Estado en la URL (`?q=&cat=&sort=`) para compartir y volver atrás.
- Estados vacíos y de error útiles ("No hay nada en *Icons* con 'react' → quitar filtro").
- **Sistema visual**: tokens en `@theme` (paleta reducida, 1 fuente variable autoalojada con `preload`), fondo estático, transiciones solo en `transform`/`opacity` y respeto a `prefers-reduced-motion`.
- Accesibilidad: foco visible, contraste AA, chips como `radio`/`checkbox` reales.

### Fase 4 · Flujo de aportación (M) ✅
Hecha con OpenSpec (change `submit-flow`; specs `post-submission` y `link-metadata`). Resultado:
- Páginas `/submit` y `/submit/:id` (carga diferida, ~8 KB gzip); el modal y `PostForm.jsx` desaparecen. Entradas: "+ Add tool" en el header y el menú, y "Edit post" en My posts. Tras un login OAuth se vuelve a la página protegida de la que se venía.
- Edge Function `fetch-metadata` (`supabase/functions/`): metadatos (`{ url }`) y proxy de imágenes (`{ image }`). Valida el token contra Auth (`verify_jwt = false`, para que funcione con claves legacy y publishable). SSRF: http(s) en puertos por defecto, DNS (`Deno.resolveDns`) comprobado en cada salto, máx. 3 redirecciones, 5 s, 1 MB de HTML y 5 MB de imagen. Parser y utilidades puras con tests en Vitest.
- Imágenes optimizadas en el navegador y alojadas en nuestro Storage: 800 px + miniatura 400 px + favicon 64 px (WebP). Los SVG/ICO se decodifican con `<img>`.
- Duplicados con `urlKey()` (réplica de `public.url_key()`, mismos casos en Vitest y pgTAP) contra el catálogo en memoria, y aviso si la BD lo rechaza (23505).
- Guardado sin huérfanos: sube → guarda → borra lo subido si falla / borra lo sustituido si sale bien.
- `lib/db.ts` ya no entra en el bundle inicial (`getProfileById` vive en `authStore`): el JS inicial sigue en ≈ 122 KB gzip.

Plan original:
- **Pegas la URL → se autocompleta todo.** Edge Function `fetch-metadata` (Deno) que, para usuarios autenticados, descarga el HTML y devuelve `og:title`, `og:description`, `og:image` y favicon. Protecciones: solo http(s), bloqueo de IPs privadas (SSRF), timeout de 5 s y límite de tamaño.
- La imagen OG pasa por el optimizador que ya tenemos (`lib/images.js`) y genera **800 px + miniatura de 400 px**. Sigue pudiendo subir o arrastrar una imagen propia.
- Aviso de duplicado al pegar una URL que ya existe.
- Selector de categorías (máx. 3) y vista previa en vivo de la tarjeta.
- Admin: publica directamente. Usuario: queda en `pending`.
- Editar un post rechazado muestra el motivo y lo reenvía a revisión.

### Fase 5 · Cuenta (S) ✅
Hecha con OpenSpec (change `account-page`; specs `account` y `bookmarks`, y `catalog-explorer` modificada). Resultado:
- `/account` sustituye a `/dashboard/*` (redirige; `/dashboard/admin` → `/admin`):
  - Perfil y contadores por estado, que además filtran (`?status=`).
  - Pestañas My posts / Saved (`?tab=saved`); filas con estado, fecha, motivo de rechazo, editar, abrir y borrar.
  - Cerrar sesión y borrar la cuenta (escribir `DELETE`).
- Borrar la cuenta: RPC `delete_my_account()` (migración nueva, `security definer`; el admin no puede). Las cascadas borran perfil, posts y favoritos; después la app limpia su carpeta de Storage con el token aún válido.
- Favoritos:
  - Botón de guardar (icono de marcador, para no confundirlo con la estrella de "featured") en tarjetas y filas, con cambio optimista. Sin sesión lleva al login y se guarda al volver.
  - Filtro "Saved" (`?saved=1`) combinable con búsqueda y categoría.
- Tarjetas y filas con "enlace estirado" (`<article>` + `<a>` con `::after`), porque un botón no puede ir dentro de un enlace.
- Fuera el código heredado: `DashboardLayout`, `Sidebar`, `MyPostsPage`, `ProfilePage`, `ManagedPostCard`, `Label`. Ya no queda JSX.
- Política de privacidad actualizada (borrado inmediato desde `/account`).
- JS inicial ≈ 122 KB gzip (sin cambios).
- **Pendiente del propietario:** `pnpm db:push` de la migración `account_deletion` tras fusionar.

### Fase 6 · Panel de admin (M) ✅
Dividida en dos partes, cada una con su PR.

**6a: moderación** (OpenSpec `admin-moderation`). Resultado:
- `/admin` con pestañas, en carga diferida:
  - **Queue**: pendientes del más antiguo al más reciente. Approve / Reject con motivo (rápidos o texto) / Edit, con atajos `J`/`K`/`A`/`R`/`E`.
  - **Posts**: búsqueda, filtros y orden en la URL; estado, destacado, abrir, editar y borrar.
  - Cambios optimistas que deshacen solo el post que falla, y una sola recarga al terminar la última acción.
- Relleno de favicons y miniaturas en `/admin/posts` (navegador + `fetch-metadata`, concurrencia 3, parar, reintentar fallidos). Los archivos van a la carpeta del admin.
- Contador de pendientes en el header (punto en el avatar y número en el menú), solo para el admin, en un módulo ligero (+1,4 KB al JS inicial).
- El admin que edita un post ajeno vuelve al panel y el post conserva su estado.
- `ui/SelectMenu` genérico (lo usan el orden del explorador y los filtros del panel).
- Sin cambios de BD (las políticas y el trigger ya lo cubrían).

**6b: catálogo y usuarios** (OpenSpec `admin-management`). Resultado:
- **Categories** (`/admin/categories`): crear y editar (nombre, slug, color, icono de una lista de ~50, descripción), reordenar arrastrando o con flechas (una sola RPC `reorder_categories`) y borrar reasignando sus posts (`delete_category`, sin duplicar ni pasar de 3 por post). Los iconos extra van en un chunk que el explorador solo descarga si una categoría los usa.
- **Users** (`/admin/users`): avatar, nombre, email, proveedor, alta, último acceso y posts por estado (RPC `admin_list_users`, solo admin). Búsqueda, orden y dar o quitar admin (`set_user_admin`; nadie puede quitarse el rol a sí mismo).
- **Autor** en la cola y en la lista de posts; filtro `?author=` con chip, enlazado desde Users.
- **Email al admin**: tras enviar un post o reenviar uno rechazado, la app llama a `notify-admin` sin esperar. La función comprueba autor, estado y antigüedad y marca `posts.notified_at` de forma atómica (1 email por post cada 10 min). Resend por `fetch`; sin `RESEND_API_KEY` solo lo escribe en el log. Ver README.
- **Imágenes huérfanas** en `/admin/posts`: `admin_orphan_images` lista las de más de 24 h que no usa ningún post y se borran por lotes con la API de Storage.
- BD: migración `admin_management` + `admin.test.sql` (26 pruebas). Nueva política `post_images_admin_select`: sin ella, Storage no dejaba al admin borrar archivos de otros usuarios (también afectaba al borrar posts ajenos desde la 6a).
- JS inicial: +0,9 KB gzip por la división de chunks compartidos (lucide, `url`) y la carga diferida de iconos.

Plan original:
- **Cola de moderación**: pendientes con vista previa, aprobar / rechazar con motivo / editar antes de aprobar. Atajos `A` y `R`. Contador en el header.
- **Posts**: tabla con búsqueda, filtros por estado y categoría, editar, borrar, marcar `featured` y ver clics.
- **Categorías**: CRUD, color, icono, descripción y orden (arrastrar). No se puede borrar una categoría con posts sin reasignarlos.
- **Usuarios**: lista con nº de posts, último acceso y conceder o quitar admin.
- **Rellenar favicon y miniatura de los posts antiguos** (decidido en la Fase 4): botón en el panel que recorre los posts sin `favicon`/`thumbnail` y los genera en el navegador con `fetch-metadata` y el optimizador de `/submit`. Sin service key ni dependencias nuevas.
- (Opcional) Email al admin cuando entra un `pending`: Database Webhook → Edge Function → Resend (estaba en el TODO).

### Fase 7 · Contract, rendimiento y cierre (S) ✅
OpenSpec `contract-and-polish`. Resultado:

**BD (contract).** Una migración, con plantilla de vuelta atrás en `docs/rollback-contract.sql`:
- Columnas en inglés (`title`, `description`, `image`, `url`, `status`, `user_id`, `categories.name`), con sus restricciones e índices.
- Funciones recreadas y `search_posts` borrada.
- Políticas de Storage con nombres coherentes. `profiles` pasa a ser de solo lectura para el cliente.
- **Despliegue:** fusionar y lanzar `pnpm db:push` en seguida (corte de 1–2 min).

**Rendimiento.** Se mide con `pnpm perf`: build de producción contra el Supabase local, vía un proxy que comprime con gzip y sirve las imágenes en el mismo origen, como en producción. Móvil 412×823, CPU 4× y 1,6 Mbps / 150 ms; mediana de 5 ejecuciones.

| Métrica | Antes | Después | Presupuesto |
|---|---|---|---|
| JS inicial (gzip) | 122,5 KB | 109,7 KB | ≤ 110 KB |
| LCP en frío | 3,1 s* | 2,33 s | < 2,5 s |
| LCP con caché | 1,0 s | 1,1 s | < 1,5 s |
| CLS | 0,015 | 0,013 | < 0,05 |
| Peor interacción | 48–64 ms | 64–96 ms | < 100 ms |

\* Medido antes de añadir el proxy al script, así que no es directamente comparable. Con el script sin proxy, el LCP en frío final es de 2,46–2,66 s.

La peor interacción varía bastante entre ejecuciones con la CPU limitada: entre 64 y 120 ms en las 12 medidas de esta fase, 3 de ellas por encima de 100 ms, todas con el servidor de desarrollo abierto a la vez.

Qué se ha hecho:
- Avisos (sonner), analítica, cursor, menú de cuenta, vista de lista y estados vacíos, fuera del arranque.
- `prefetch.ts` pide el catálogo a los ~0,4 s en lugar de a los ~1,6 s.
- Fuentes precargadas, e Inter solo en sus subconjuntos latinos.
- Imágenes con prioridad solo en la primera fila.

**React Compiler:** probado y descartado. Sumaba 3,1 KB (112,8 KB) y no mejoró la interacción (96–112 ms frente a 88 ms sin él).

**Seguridad.**
- Arreglado:
  - `handle_auth_user_insert` sin `search_path` fijo.
  - Permisos de escritura de `profiles` que no se usaban.
  - `X-Frame-Options: DENY`.
  - 7 políticas que evaluaban `auth.uid()` por fila.
  - Índice para `posts.reviewed_by`.
- Comprobado con tests y en el navegador:
  - Nuevos tests pgTAP de permisos (93 en total).
  - `supabase db lint` y los asesores de seguridad, sin avisos.
  - Edge Functions: 401 sin sesión; SSRF bloqueado también con dominios que resuelven a 127.0.0.1.
  - CSP sin violaciones en `/`, `/login`, `/account`, `/admin` y `/submit`.
- Pendiente (aceptado): 8 avisos de rendimiento por políticas permisivas solapadas (admin + propias), sin impacto con este volumen de datos. CORS `*` en las Edge Functions, que sin token no hacen nada.

**Docs:**
- Privacidad y Términos (en `/service`) reescritos según lo que la app hace hoy.
- README: modelo de datos, despliegue de migraciones que rompen, `pnpm perf` y estado de `notify-admin` (no desplegada).

---

## 4. Orden y dependencias
```
Fase 0 (dominio + CLI) ─┬─> Fase 1 (BD v2) ─> Fase 2 (arquitectura) ─> Fase 3 (explorador)
                        │                                            ├─> Fase 4 (aportar)
                        │                                            ├─> Fase 5 (cuenta)
                        │                                            └─> Fase 6 (admin)
                        └─> (el dominio se puede hacer ya, es independiente)
Fases 3-6 ─> switch (merge redesign → main) ─> Fase 7 (contract)
```

## 5. Decisiones abiertas
1. ¿Catálogo completo en memoria (recomendado) o mantener la paginación en servidor?
2. ¿Renombrar columnas a inglés en la Fase 7?
3. ¿Tienes Docker Desktop para la BD local, o creamos un proyecto Supabase de *staging*?
4. Filtro de categorías: ¿selección única (recomendado) o multi-selección OR?
5. ¿Validas la lista de 17 categorías? ¿"AI" única o separar ya *AI Skills*?
6. ¿Favoritos personales (Fase 5) y email al admin (Fase 6): sí o no?
