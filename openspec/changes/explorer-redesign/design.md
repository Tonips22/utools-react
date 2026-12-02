# Design

## Context

Ver proposal.md (Why).

La Fase 2 dejó el catálogo entero en memoria, que se descarga sin supabase-js y se filtra al instante; la URL es la fuente de verdad de los filtros. Las variantes visuales se eligieron comparándolas en un laboratorio temporal (`/lab`):
- **Grano:** textura SVG con opacidad 0.35.
- **Cursor:** A + B + C (morph, etiquetas y ráfaga), siempre activos.
- **Tarjetas:** holo en la cuadrícula y fila "Google" en la lista.
- **Categorías:** pestañas + `#categoria`.

## Goals / Non-Goals

**Goals:**
- Cero renders de React en `mousemove`/`scroll` (cursor, tilt de las tarjetas y header).
- Animar solo `transform`/`opacity` (y tamaños en el cursor, que es un único elemento pequeño).
- Respetar `prefers-reduced-motion` y no mostrar el cursor en táctil.
- No aumentar el JS inicial.

**Non-Goals:**
- Favicons y miniaturas reales: llegan en la Fase 4, con `fetch-metadata`. Hasta entonces se muestra la inicial del dominio.
- Favoritos en el explorador (Fase 5).
- Rediseño de `/account`, `/admin` y el formulario de posts (fases 4–6). Solo se migra su uso de `Button`.

## Decisions

### Buscador que pasa al header
- **Cómo:** un `IntersectionObserver` sobre el buscador del hero activa el modo compacto del header. El header monta su propio `SearchBar`, controlado con el mismo valor de la URL, así que hay una sola fuente de verdad. Aparece con fade y slide (`opacity`/`transform`).
- **Alternativa descartada:** la View Transitions API para "mover" el input. Durante una transición el navegador congela la página en una captura, y si ocurre en mitad de un scroll se nota como un tirón. Además obliga a `flushSync` en cada cambio de visibilidad.
- **Al filtrar,** el hero se compacta (menos altura) en vez de hacer scroll automático. Así el foco y el cursor de texto no saltan de un input a otro mientras se escribe.

### `#categoria` en el buscador
- El texto se guarda tal cual en `?q=`. Un parser puro (`parseHashQuery`) separa el texto de búsqueda del `#token` final.
- El token final no se usa para filtrar, para no vaciar los resultados mientras se escribe.
- Al elegir una sugerencia se elimina el token y se fija `?cat=`.

### Vista grid/lista
- Se guarda en `?view=list` (la cuadrícula es el valor por defecto y no aparece en la URL) y en `localStorage` (`utools:view`).
- Sin parámetro en la URL, se usa `localStorage`.

### Tarjeta holo
- La inclinación y la posición del brillo se escriben como variables CSS en el `pointermove` de la propia tarjeta, sin estado.
- Con `prefers-reduced-motion` no hay inclinación.
- El `memo` y el registro de clics se mantienen.

### Pestañas de categorías
- Pestañas visibles: las 6 con más resultados para la búsqueda actual, y la activa siempre entre ellas.
- El resto va en "More", un popover que se cierra con Escape o al hacer clic fuera.
- La barra de subrayado se posiciona escribiendo `left` y `width` desde un `useLayoutEffect`, sin estado.

### Cursor
- **Movimiento:** un único bucle rAF que se detiene cuando todo está quieto. La cabeza sigue al puntero con interpolación (lerp ≈ 0.3). Cuatro puntos de estela siguen a la cabeza con un lerp más lento.
- **Reposo:**
  - Offset arriba a la derecha (`translate` del círculo).
  - La estela se recoge sola al detenerse el ratón.
  - Tras 1,2 s sin movimiento, el punto "respira" (animación de `scale` con brillo).
- **Clasificación con `data-cursor`:**
  - `primary|success|danger|neutral`: morph, el círculo toma el rect y el `border-radius` del botón y el botón se desplaza un 15 % hacia el puntero mediante la propiedad `translate`. No choca con `hover:scale`, que en Tailwind 4 usa la propiedad `scale`.
  - `card`: "Open ↗".
  - Los inputs de texto se detectan solos y muestran la barra.
  - `a[href]` sin `data-cursor`: círculo blanco algo mayor, con un icono ↗.
  - Otros interactivos (pestañas, chips): anillo blanco sutil.
- **Ráfaga:** en cada clic con ratón, del color del elemento (degradado rosa si no es una acción).
- **Alternativa descartada:** estirar el punto según la velocidad. Necesitaba un elemento extra con rotación y escala por frame, y la estela da la misma sensación de movimiento con menos complejidad.

### Botones
- `variant` sustituye a `type`. Los colores de acción son tokens nuevos de `@theme` (`success`, `danger`, `neutral`).
- El hover suave es una utilidad `hover-soft` de Tailwind.

## Risks / Trade-offs

- **[El cursor propio puede despistar sobre elementos densos]** → El morph solo se aplica a botones explícitos. Los enlaces y las pestañas usan formas pequeñas, y el puntero del sistema sigue visible.
- **[El tilt 3D en cuadrículas largas]** → Solo hay estilos activos en la tarjeta bajo el ratón, porque las demás no tienen transform aplicado.
- **[`backdrop-filter` en el header compacto]** → Solo está activo en modo compacto. En móvil el blur es menor.
