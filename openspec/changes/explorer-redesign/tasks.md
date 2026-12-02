# Tasks

## 1. Identidad visual

- [x] 1.1 Fondo: gradientes en `body::before` y grano SVG (opacidad 0.35) en `body::after`, sin animación con reduced-motion. Verificar visualmente y con la emulación de reduced-motion.
- [x] 1.2 `Button` con `variant` (primary/success/danger/neutral) + `data-cursor`, tokens de color y la utilidad `hover-soft`; migrar todos los usos. Verificar: `pnpm typecheck` y que no quede ningún `type="submit|cancel|danger"` en `Button`.
- [x] 1.3 Cursor:
  - Reposo arriba a la derecha, estela y respiración en idle.
  - Morph magnético en botones.
  - "Open ↗" en tarjetas, círculo blanco con ↗ en enlaces y barra en inputs.
  - Ráfaga en cada clic.
  - Verificar con Playwright (clases y capturas) y sin errores en consola.

## 2. Explorador

- [x] 2.1 `parseHashQuery` + tests unitarios (texto, `#token` final, sin token). Verificar: `pnpm test`.
- [x] 2.2 `SearchBar` con sugerencias `#categoria`, etiqueta de la categoría activa (quitar con × o Retroceso) y atajos solo en la instancia activa. Verificar en el navegador.
- [x] 2.3 `CategoryTabs`: pestañas + "More" (Escape y clic fuera lo cierran) y scroll horizontal en móvil. Verificar en el navegador a 1440 px y a 375 px.
- [x] 2.4 `PostCard` holo (cuadrícula) y `PostRow` (lista), ambos registrando el clic. Verificar que un clic llama una vez a `register_click`.
- [x] 2.5 `ExplorerPage`:
  - Primera vista de altura fija y resultados con altura mínima, para que no haya saltos al filtrar.
  - Barra con contador, `SortSelect` y `ViewToggle` (con `?view=` + localStorage).
  - `EmptyState` con acciones y estado de error con Retry.
  - Verificar la URL y atrás/adelante.
- [x] 2.6 `Header` sin logo ni buscador, no fijo: "Star on GitHub" y "Sign in" arriba a la derecha. Botones con `data-cursor` y menú de cuenta con hover suave. Verificar que `position` no es fixed ni sticky y que cambiar de pestaña no mueve el scroll.

## 3. Cierre

- [x] 3.1 Borrar el laboratorio `/lab` y su ruta. Verificar que `/lab` da 404.
- [ ] 3.2 `pnpm check` en verde. JS inicial ≤ 115 KB gzip. *(check en verde; JS inicial ≈ 122 KB gzip: +7 KB por iconos de categorías, buscador con sugerencias, pestañas y lista. Pendiente de recortar o aceptar.)*
- [x] 3.3 Marcar la Fase 3 en `docs/PLAN-REDISENO.md`.

## Workflow follow-up

- Tras la revisión del propietario: `/openspec-archive-change explorer-redesign` para fusionar las specs en `openspec/specs/`.
