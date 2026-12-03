# catalog-explorer Specification

## Purpose

Define cómo un visitante busca, filtra, ordena y abre los recursos del catálogo público desde la página principal.

## Requirements

### Requirement: Primera vista tipo buscador
La página principal SHALL mostrar al cargar una primera vista limpia con:
- El nombre de la app.
- Un buscador centrado.
- El número total de recursos.
- La navegación de categorías.

Los resultados SHALL ir debajo de esa primera vista.

#### Scenario: Carga sin filtros
- **WHEN** un visitante abre `/` sin parámetros
- **THEN** ve el buscador centrado como elemento principal y los resultados empiezan por debajo de esa primera vista

#### Scenario: Cambio de filtro sin saltos
- **WHEN** el visitante cambia de categoría, de búsqueda o de orden
- **THEN** la primera vista conserva su altura y la posición de scroll no cambia, aunque haya pocos resultados

### Requirement: Acciones de cuenta en la primera vista
"Star on GitHub" y "Sign in" (o el avatar con el menú de cuenta) SHALL estar arriba a la derecha de la primera vista, sin logo, y SHALL desplazarse con la página (ni fijos ni sticky). No SHALL haber un buscador en el header.

#### Scenario: Scroll
- **WHEN** el visitante hace scroll hacia los resultados
- **THEN** las acciones de cuenta desaparecen con la primera vista y no aparece ninguna barra fija

### Requirement: Búsqueda instantánea
La búsqueda SHALL filtrar en memoria por título, dominio y descripción, sin distinguir mayúsculas ni tildes. `/` o `Ctrl/⌘+K` SHALL enfocar el buscador y `Esc` SHALL vaciarlo.

#### Scenario: Búsqueda sin tildes
- **WHEN** el visitante escribe "animacion"
- **THEN** aparecen los recursos que contienen "animación"

### Requirement: Filtro por una categoría
El visitante SHALL poder filtrar por una sola categoría a la vez de dos formas:
- Desde las pestañas: las categorías con más recursos están visibles y el resto, en un menú "More".
- Escribiendo `#slug` en el buscador.

La categoría activa SHALL estar siempre visible.

#### Scenario: Pestaña
- **WHEN** el visitante pulsa la pestaña "Icons"
- **THEN** solo se muestran recursos de Icons y la pestaña queda marcada

#### Scenario: Categoría desde "More"
- **WHEN** elige una categoría del menú "More"
- **THEN** se aplica el filtro y esa categoría pasa a verse como pestaña activa

#### Scenario: Escribiendo #categoria
- **WHEN** escribe `#ico` en el buscador
- **THEN** se sugieren las categorías que empiezan así; al elegir una (clic o Enter):
  - se aplica el filtro,
  - el `#ico` desaparece del texto,
  - y la categoría se muestra como etiqueta removible dentro del buscador

#### Scenario: Quitar la categoría desde el buscador
- **WHEN** el buscador está vacío y el visitante pulsa Retroceso
- **THEN** se quita el filtro de categoría

### Requirement: Orden
El visitante SHALL poder ordenar por Most relevant (por defecto), Newest, A → Z y Z → A.

#### Scenario: Cambio de orden
- **WHEN** elige "Newest"
- **THEN** los resultados se ordenan por fecha de publicación descendente

### Requirement: Vista cuadrícula o lista
El visitante SHALL poder alternar entre cuadrícula y lista. La elección SHALL recordarse en el navegador para próximas visitas.

#### Scenario: Cambio a lista
- **WHEN** elige la vista de lista
- **THEN** cada recurso se muestra como una fila con icono, dominio, categoría, título y descripción en una línea

#### Scenario: Preferencia recordada
- **WHEN** vuelve a abrir `/` sin parámetro de vista
- **THEN** se usa la última vista elegida

### Requirement: Estado en la URL
Búsqueda, categoría, orden, vista y favoritos SHALL reflejarse en la URL (`?q=&cat=&sort=&view=&saved=1`), omitiendo los valores por defecto, para poder compartir el enlace.

#### Scenario: Enlace compartido
- **WHEN** alguien abre `/?cat=icons&sort=az`
- **THEN** ve Icons ordenado de A a Z

### Requirement: Abrir un recurso
Toda la tarjeta o fila, salvo el botón de favorito, SHALL ser el enlace al recurso, que se abre en una pestaña nueva. Cada apertura SHALL contar como máximo un clic por recurso y día en el navegador.

#### Scenario: Apertura
- **WHEN** el visitante pulsa una tarjeta (clic o clic central)
- **THEN** se abre el recurso en otra pestaña y se registra el clic

#### Scenario: Pulsar el favorito
- **WHEN** el visitante pulsa guardar dentro de la tarjeta
- **THEN** no se abre el recurso ni se registra un clic

### Requirement: Carga progresiva
Los resultados SHALL mostrarse de 24 en 24, añadiendo más al acercarse al final.

#### Scenario: Scroll al final
- **WHEN** quedan más resultados y el visitante se acerca al final
- **THEN** se añaden los siguientes 24

### Requirement: Estados vacío y de error
Sin resultados, la página SHALL explicar qué filtros están activos y ofrecer quitarlos. Si el catálogo no se puede descargar y no hay copia local, SHALL ofrecer reintentar.

#### Scenario: Sin resultados
- **WHEN** no hay nada en Icons que coincida con "react"
- **THEN** se indica y se ofrecen las acciones de quitar la categoría y de limpiar la búsqueda

#### Scenario: Error de red
- **WHEN** falla la descarga y no hay catálogo en caché
- **THEN** se muestra un mensaje y un botón "Retry"

### Requirement: Filtro de favoritos
Con sesión, la barra de resultados SHALL tener un botón "Saved" que muestre solo los recursos guardados. El filtro SHALL combinarse con la búsqueda y la categoría. Sin favoritos, SHALL mostrarse un estado vacío que explique cómo guardarlos.

#### Scenario: Mis iconos guardados
- **WHEN** el usuario activa "Saved" y escribe `#icons`
- **THEN** ve solo sus favoritos de la categoría Icons

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión abre `/?saved=1`
- **THEN** ve el catálogo completo, sin el filtro
