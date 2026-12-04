# category-management Specification

## Purpose

Permite al admin gestionar desde `/admin/categories` las categorías con las que se clasifica y filtra el catálogo, sin tocar la base de datos a mano.

## Requirements

### Requirement: Lista de categorías
`/admin/categories` SHALL listar todas las categorías en su orden manual. De cada una SHALL mostrar el icono, el color, el nombre, el slug, la descripción y cuántos posts tiene. Solo el admin SHALL poder abrirla.

#### Scenario: Abrir la sección
- **WHEN** el admin abre `/admin/categories`
- **THEN** ve las 17 categorías en su orden manual, cada una con su número de posts

### Requirement: Crear y editar categorías
El admin SHALL poder crear una categoría y editar una existente: nombre (1–40 caracteres, único), slug (minúsculas, números y guiones, único; se propone a partir del nombre), color, icono elegido de una lista y descripción opcional (máximo 160). Una categoría nueva SHALL ir al final del orden.

#### Scenario: Crear una categoría
- **WHEN** el admin crea "Audio" con un color y un icono
- **THEN** aparece al final de la lista con el slug `audio` y, al recargar el catálogo, como pestaña en el explorador

#### Scenario: Nombre repetido
- **WHEN** el admin intenta guardar una categoría con el nombre o el slug de otra
- **THEN** no se guarda y se indica qué campo está repetido

### Requirement: Reordenar categorías
El admin SHALL poder cambiar el orden de las categorías arrastrándolas y también con controles de teclado (subir y bajar). El nuevo orden SHALL guardarse de una vez. Es el orden del selector de categorías al enviar un post y de las sugerencias de `#`; en las pestañas del explorador, que van por número de posts, SHALL usarse para desempatar.

#### Scenario: Arrastrar
- **WHEN** el admin arrastra "Learning" a la primera posición
- **THEN** queda la primera en la lista y, al enviar un post, es la primera categoría del selector

#### Scenario: Con el teclado
- **WHEN** el admin enfoca "Icons" y pulsa el control de subir
- **THEN** "Icons" intercambia su posición con la anterior y el cambio se guarda

### Requirement: Borrar categorías
El admin SHALL poder borrar una categoría tras confirmar. Si tiene posts, SHALL elegir otra categoría a la que reasignarlos; a un post que ya la tenga no SHALL duplicársele, y ningún post SHALL superar el máximo de 3. Sin posts, SHALL bastar con confirmar.

#### Scenario: Categoría con posts
- **WHEN** el admin borra "Videos", que tiene posts, eligiendo "Images"
- **THEN** "Videos" desaparece y sus posts pasan a tener "Images" (los que ya la tenían no se duplican)

#### Scenario: Sin elegir destino
- **WHEN** el admin intenta borrar una categoría con posts sin elegir otra
- **THEN** no se puede confirmar

### Requirement: Integridad de las categorías
Solo el admin SHALL poder crear, modificar, reordenar o borrar categorías, también llamando directamente a la API. Un fallo al guardar SHALL dejar la lista como estaba y avisar.

#### Scenario: Usuario normal por la API
- **WHEN** un usuario sin permisos intenta reordenar o borrar una categoría llamando a la API
- **THEN** la petición se rechaza y las categorías no cambian
