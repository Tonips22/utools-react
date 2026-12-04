# Proposal

## Why

El explorador (`/`) es la app entera, pero tras la Fase 2 su interfaz es provisional: los filtros ocupan todo el ancho, las tarjetas son altas y poco escaneables y nada la identifica como parte de tonigt.dev. Con la arquitectura ya lista, toca darle la cara definitiva: minimalista, tipo buscador y con la identidad visual del portfolio.

## What Changes

- **Primera vista limpia estilo buscador:** título, buscador centrado y ancho, contador y pestañas de categorías. "Star on GitHub" y "Sign in" arriba a la derecha, sin logo y sin header fijo.
- **Categorías:** pestañas tipo Google con las más pobladas más un menú "More", y filtro escribiendo `#categoria` en el buscador.
- **Tarjetas nuevas:**
  - Cuadrícula "holo", con inclinación 3D y brillo que siguen al ratón.
  - Vista de lista tipo resultado de Google.
  - Selector grid/lista que se recuerda.
- **Orden y estados:** selector de orden compacto, y estados vacío y de error con acciones útiles.
- **Identidad tonigt.dev:** fondo con gradientes arriba y grano animado (textura SVG, sin descarga).
- **Botones:**
  - Se mantiene el hover con halo.
  - Variantes `primary` (degradado), `success` (verde), `danger` (rojo) y `neutral` (gris).
  - El resto de componentes usa un hover suave, sin halo.
- **Cursor rediseñado:**
  - En reposo se sitúa arriba a la derecha del puntero y deja una estela al moverse.
  - Sobre un botón se convierte en su contorno, con atracción magnética.
  - Muestra "Open ↗" en blanco sobre tarjetas y enlaces, una barra sobre los campos de texto y un anillo blanco sobre el resto.
  - Lanza una ráfaga de partículas blanca al hacer clic.
- **BREAKING (interno):** el prop `type` de `Button` pasa a llamarse `variant` (`submit` → `primary`, `cancel` → `neutral`).

## Capabilities

### New Capabilities
- `catalog-explorer`: cómo se busca, filtra, ordena y visualiza el catálogo público en `/` (layout, URL, vistas y estados).
- `visual-identity`: identidad visual compartida por toda la app (fondo, variantes y hover de los botones, y cursor).

### Modified Capabilities

## Impact

- **Código:**
  - `src/features/catalog/*`: página, buscador, categorías y tarjetas.
  - `src/layout/Header.tsx`.
  - `src/ui/Button.tsx`, `src/ui/Cursor.tsx` y `cursor.css`.
  - `src/styles/index.css`.
  - Los usos de `Button` en account y submit.
- **BD, API y dependencias:** sin cambios de BD ni de API y sin dependencias nuevas.
- **Rendimiento:**
  - El JS inicial no debe crecer respecto a la Fase 2 (≈ 115 KB gzip).
  - El fondo deja de repintarse al hacer scroll.
