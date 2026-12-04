# Tasks

## 1. Medida de partida

- [x] 1.1 Guardar el script de medida en `scripts/perf.mjs`:
  - Lo que hace: build de producción, `vite preview`, Playwright con móvil 412×823, CPU 4× y 1,6 Mbps/150 ms.
  - Qué mide: JS inicial gzip, LCP en frío y con caché, CLS y peor interacción (pestaña + buscador).
  - Añadir el script `pnpm perf`.

  Verificar que dos ejecuciones seguidas dan LCP con < 15 % de diferencia y anotar la línea base.

## 2. BD: contract

- [x] 2.1 Crear la migración `contract` (`pnpm db:new contract`):
  - Renombrar las columnas de `posts` y `categories`, y las restricciones e índices.
  - Recrear `enforce_post_rules`, `register_click`, `admin_list_users` y `admin_orphan_images`.
  - `drop function search_posts`.
  - Renombrar las políticas de Storage por defecto.
  - Quitar las políticas de insert, update y delete de `profiles` y revocar esos permisos.

  Verificar que `pnpm db:reset` aplica sin errores.
- [x] 2.2 Adaptar `supabase/seed.sql` y los tests pgTAP a los nombres nuevos. Añadir a `data_model.test.sql` los casos de la spec `data-model`: nombre antiguo inexistente, `search_posts` retirada, usuario normal → `pending`, URL duplicada. Verificar que `pnpm db:test` pasa.
- [x] 2.3 Ampliar `security.test.sql`:
  - `search_path` fijo en todas las `security definer`.
  - Ninguna función de admin ejecutable por `anon`.
  - `profiles` sin insert, update ni delete del cliente.
  - `anon` sin escritura en ninguna tabla.
  - Subida en carpeta ajena rechazada.

  Verificar que `pnpm db:test` pasa.
- [x] 2.4 Regenerar `src/lib/database.types.ts` y quitar la traducción de columnas en `features/catalog/api.ts`, `lib/db.ts` y `supabase/functions/notify-admin`. Verificar con `pnpm typecheck` y con una búsqueda de `titulo|descripcion|imagen|enlace|estado|usuario_id|nombre` en `src/`, `supabase/functions/`, `supabase/seed.sql` y `supabase/tests/` que no queda ningún uso como identificador.
- [x] 2.5 Recorrer la app en local (explorador, enviar y editar un post, cuenta, favoritos, cola, posts, categorías, usuarios y relleno). Verificar con Playwright que todo funciona sin errores en consola.

## 3. Rendimiento

- [x] 3.1 Avisos en diferido: `lib/toast.ts` importa `sonner` en el primer aviso, encola mientras carga, y `LazyToaster` se monta entonces. Verificar con el script de medida que sonner no está en el JS inicial y que el aviso al aprobar un post en el panel aparece (con su "Undo").
- [x] 3.2 Analytics y cursor en diferido, con `lazy()` tras `requestIdleCallback`; el cursor solo con `pointer: fine`. Verificar que el cursor sigue funcionando en escritorio (Playwright: `data-kind` cambia al pasar por un botón) y que no se descarga en móvil.
- [x] 3.3 Crear `src/prefetch.ts` y su `<script type="module">` en `index.html`, con los campos de la consulta compartidos con `api.ts` y uso de las promesas en `fetchCatalog`. Verificar en la cascada de red que la consulta del catálogo empieza antes de que termine de descargarse el JS, y que con copia reciente en `localStorage` no se lanza.
- [x] 3.4 Precargar las fuentes con un plugin `transformIndexHtml` en `vite.config.ts`. Verificar en `dist/index.html` los dos `<link rel="preload" as="font">` con los nombres con hash correctos.
- [x] 3.5 Imágenes de tarjeta: carga inmediata y `fetchpriority="high"` solo para la primera fila de la cuadrícula (1 en móvil, hasta 4 en escritorio). Sin `srcset`: en móvil elegiría la imagen grande (ver diseño 5). Inter solo con sus subconjuntos latinos. Verificar en la cascada que en móvil solo la primera imagen va con prioridad, que no se descarga el subconjunto cirílico y que el CLS sigue < 0,05.
- [x] 3.6 Medir con `pnpm perf`. Verificar JS inicial ≤ 110 KB, LCP < 2,5 s en frío y < 1,5 s con caché, CLS < 0,05 y peor interacción < 100 ms. Si algo no llega, pararse y proponer ajustes antes de seguir.
- [x] 3.7 React Compiler: cambiar a `@vitejs/plugin-react` + `babel-plugin-react-compiler`, medir con `pnpm perf` y aplicar la regla del diseño (quedárselo solo si la interacción mejora ≥ 10 ms o 10 % y el JS sigue ≤ 110 KB; si no, revertir). Verificar que `pnpm check` pasa y anotar el resultado en el plan.

## 4. Seguridad

- [x] 4.1 Ejecutar `supabase db lint` y corregir los avisos de las funciones propias. Verificar que la salida queda sin errores.
- [x] 4.2 Revisar las Edge Functions (sesión obligatoria; SSRF de `fetch-metadata`). Verificar con `curl` que la clave anónima da 401 en ambas.
- [x] 4.3 `vercel.json`: añadir `X-Frame-Options: DENY` y repasar la CSP. Verificar con `vite preview` y unas cabeceras equivalentes que no hay violaciones de CSP en consola al recorrer `/`, `/login`, `/account` y `/admin`.

## 5. Docs

- [x] 5.1 Reescribir `src/pages/legal/Privacy.tsx` según la spec `legal-info`, con "Last updated". Verificar en el navegador que todos los datos de la lista aparecen y que no se menciona nada inexistente.
- [x] 5.2 Reescribir `src/pages/legal/Terms.tsx` según la spec `legal-info`, con "Last updated". Verificar en el navegador.
- [x] 5.3 README:
  - Modelo de datos en inglés.
  - `pnpm perf` y sus condiciones.
  - Procedimiento de despliegue de esta fase.
  - Estado de `notify-admin`.

  Verificar que los comandos documentados existen en `package.json`.
- [x] 5.4 Dejar en `docs/rollback-contract.sql` la migración inversa como plantilla (sin aplicar). Verificar que, aplicada sobre una BD local con el contract, devuelve los nombres antiguos y `pnpm db:reset` deja todo como estaba.

## 6. Cierre

- [x] 6.1 Pasar `pnpm check` y `pnpm db:test`, y dejar la BD local reseteada. Verificar que todo pasa.
- [x] 6.2 Actualizar `docs/PLAN-REDISENO.md`: Fase 7 ✅, con las medidas antes y después, la decisión sobre React Compiler y los avisos de seguridad pendientes. Verificar que refleja lo entregado.

## Workflow follow-up

- Propietario: fusionar la PR y lanzar `pnpm db:push` en seguida. Después, revisar el Security Advisor de Supabase y pasar PageSpeed Insights en producción.
- Archivar el cambio cuando la PR esté fusionada.
