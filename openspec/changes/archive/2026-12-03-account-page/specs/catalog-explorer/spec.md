# Spec Delta

## ADDED Requirements

### Requirement: Filtro de favoritos
Con sesión, la barra de resultados SHALL tener un botón "Saved" que muestre solo los recursos guardados. El filtro SHALL combinarse con la búsqueda y la categoría. Sin favoritos, SHALL mostrarse un estado vacío que explique cómo guardarlos.

#### Scenario: Mis iconos guardados
- **WHEN** el usuario activa "Saved" y escribe `#icons`
- **THEN** ve solo sus favoritos de la categoría Icons

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión abre `/?saved=1`
- **THEN** ve el catálogo completo, sin el filtro

## MODIFIED Requirements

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
