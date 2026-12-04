# Proposal

## Why

La Fase 1 dejó la BD en modo *expand*: columnas en español (`titulo`, `enlace`, `estado`…) traducidas a mano en `features/catalog/api.ts`, `lib/db.ts` y las Edge Functions, junto a objetos que ya nadie usa (`search_posts`, políticas de Storage duplicadas). Además, la portada carga en frío más lenta de lo que debería: medido en local con CPU 4× y 4G lenta, el JS inicial ocupa 122,7 KB gzip y el LCP llega a 3,3 s, porque la consulta del catálogo no empieza hasta que se ha ejecutado todo el JS. Esta fase cierra el rediseño: *contract* de la BD, rendimiento, seguridad y documentación al día.

## What Changes

- **BREAKING (API de datos)**: columnas renombradas al inglés.
  - En `posts`: `titulo → title`, `descripcion → description`, `imagen → image`, `enlace → url`, `estado → status`, `usuario_id → user_id`.
  - En `categories`: `nombre → name`.
  - Restricciones e índices renombrados a juego; funciones, triggers, políticas, seed y tests adaptados.
  - La app desplegada antes de la migración deja de funcionar hasta que se publica la nueva (1–2 min si `pnpm db:push` se lanza justo al fusionar).
- **Limpieza de BD:**
  - Se borra `search_posts`.
  - Las políticas de Storage del bucket se unifican con nombres coherentes.
  - Se quitan las políticas de `profiles` que no hacen falta (alta y borrado por el cliente).
- **Rendimiento de la portada**, con objetivo de JS inicial ≤ 110 KB gzip y LCP en frío < 2,5 s:
  - Los avisos (sonner) se cargan con el primer aviso.
  - Analytics y el cursor se cargan cuando el navegador está libre.
  - La consulta del catálogo empieza en paralelo al JS.
  - Las fuentes se precargan.
  - Las imágenes de las primeras tarjetas tienen prioridad y usan la miniatura cuando basta.
- **React Compiler**: se prueba con el plugin de Babel. Se mide JS e interacción antes y después, y se queda solo si mejora la interacción sin salirse del presupuesto de JS.
- **Revisión de seguridad:**
  - RLS y funciones `security definer`.
  - Edge Functions.
  - Cabeceras de Vercel (CSP incluida).
  - Asesores de Supabase.

  Lo que se encuentre se arregla en este cambio o queda listado.
- **Docs:** README, Política de privacidad y Términos actualizados con lo que hace la app hoy: favoritos, borrado de cuenta, clics, analytics y panel de admin.

Fuera de alcance: PWA, quitar React Router o TanStack Query de la portada y emails (desactivados por decisión del propietario).

## Capabilities

### New Capabilities
- `data-model`: contrato público de la BD (nombres de tablas y columnas, sin objetos obsoletos) y reglas de datos que dependen de él.
- `performance-budget`: presupuesto de rendimiento de la portada (JS inicial, LCP, CLS, interacción) y qué se carga en diferido.
- `platform-security`: requisitos de seguridad de la plataforma (permisos mínimos en BD y Storage, cabeceras HTTP, Edge Functions con sesión).
- `legal-info`: contenido de la Política de privacidad y los Términos, alineado con los datos que la app trata.

### Modified Capabilities
<!-- Ninguna: los requisitos de las specs existentes no cambian (la API cambia de nombres, pero las specs no los mencionan). -->

## Impact

- **BD:**
  - Migración `contract` que renombra, recrea funciones y triggers y borra lo obsoleto.
  - `seed.sql` y los 4 ficheros pgTAP adaptados.
  - `database.types.ts` regenerado.
- **Frontend:**
  - `features/catalog/api.ts` y `lib/db.ts` (traducción de columnas).
  - `app/App.tsx` (Toaster, Analytics y Cursor en diferido) y `lib/toast.ts`.
  - `index.html` (precargas), `features/catalog/PostCard.tsx` y `PostRow.tsx` (prioridad y tamaño de imagen) y `vite.config.ts` (plugin React).
- **Edge Functions:** `notify-admin` (columnas). `fetch-metadata` no toca la BD.
- **Despliegue (propietario):** fusionar la PR y lanzar `pnpm db:push` en seguida. Si no se despliega `notify-admin`, no hace falta nada más.
- **Dependencias:** posiblemente `@vitejs/plugin-react` + `babel-plugin-react-compiler` en lugar de `@vitejs/plugin-react-swc`, según la medición.
