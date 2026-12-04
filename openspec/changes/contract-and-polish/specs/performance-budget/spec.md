# Spec Delta

## Purpose

Fija el presupuesto de rendimiento de la portada (`/`) y cómo se mide, para que Utools siga siendo rápido en móvil y no empeore con futuros cambios.

## ADDED Requirements

### Requirement: Condiciones de medida
Las métricas de este presupuesto SHALL medirse con `pnpm perf`: build de producción servido en local contra el Supabase local, con sus respuestas comprimidas con gzip como en producción, un móvil emulado (412×823), la CPU 4× más lenta y una red de 1,6 Mbps con 150 ms de latencia. Se miden dos casos:
- **En frío:** sin caché.
- **Con caché:** segunda visita.

El resultado SHALL anotarse en `docs/PLAN-REDISENO.md` al cerrar la fase.

#### Scenario: Medida repetible
- **WHEN** se ejecuta la medición dos veces seguidas sobre el mismo build
- **THEN** los valores de LCP difieren menos de un 15 %

### Requirement: JS inicial
El JavaScript que la portada descarga antes de ser interactiva SHALL pesar como máximo 110 KB comprimido con gzip. Lo que no hace falta para la primera vista SHALL cargarse después:
- Avisos.
- Analítica.
- Cursor personalizado.
- Iconos extra.
- Secciones con sesión.

#### Scenario: Primera visita
- **WHEN** un visitante abre `/` sin sesión
- **THEN** el JS inicial pesa ≤ 110 KB gzip y la librería de avisos no se descarga

#### Scenario: Primer aviso
- **WHEN** la app muestra su primer aviso (por ejemplo, al aprobar un post en el panel)
- **THEN** la librería de avisos se descarga en ese momento y el aviso aparece

### Requirement: Pintado principal
La portada SHALL alcanzar el LCP en menos de 2,5 s en frío y en menos de 1,5 s con caché. Para ello:
- La consulta del catálogo SHALL empezar en paralelo a la descarga del JS, no después.
- Las fuentes de la primera vista SHALL precargarse.

#### Scenario: Visita en frío
- **WHEN** se mide la portada sin caché en las condiciones de medida
- **THEN** el LCP es < 2,5 s

### Requirement: Estabilidad visual
La portada SHALL tener un CLS menor que 0,05: las tarjetas e imágenes reservan su espacio y la llegada del catálogo no desplaza lo ya pintado.

#### Scenario: Llega el catálogo
- **WHEN** el catálogo termina de cargar y se pintan las tarjetas
- **THEN** el título y el buscador no se mueven

### Requirement: Respuesta a interacciones
Cambiar de categoría y escribir en el buscador SHALL responder en menos de 100 ms (peor interacción medida) en las condiciones de medida.

#### Scenario: Cambiar de pestaña
- **WHEN** el visitante toca una pestaña de categoría
- **THEN** la interacción tarda < 100 ms hasta el siguiente pintado
