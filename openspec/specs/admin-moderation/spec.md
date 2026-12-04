# admin-moderation Specification

## Purpose

Define el panel de administración para moderar y gestionar los recursos del catálogo.

## Requirements

### Requirement: Acceso al panel
`/admin` y sus secciones SHALL estar disponibles solo para el admin. Un usuario sin sesión SHALL ir al login, y uno sin permisos, a la portada.

#### Scenario: Usuario normal
- **WHEN** un usuario que no es admin abre `/admin/posts`
- **THEN** se le lleva a la portada sin ver el panel

### Requirement: Cola de moderación
`/admin` SHALL listar los posts pendientes del más antiguo al más reciente. De cada uno SHALL mostrar la imagen, el título, la descripción, el dominio con enlace a la web, las categorías, la fecha de envío y el autor (avatar y nombre, o "Deleted user" si ya no existe). Sin pendientes, SHALL mostrar que la cola está vacía.

#### Scenario: Cola vacía
- **WHEN** no hay posts pendientes
- **THEN** se muestra "All caught up" y un acceso a la lista de posts

#### Scenario: Autor del pendiente
- **WHEN** un usuario llamado "Ana" envía un post
- **THEN** en la cola aparece con el avatar y el nombre de Ana junto a la fecha de envío

### Requirement: Aprobar
El admin SHALL poder aprobar un pendiente. El post SHALL quedar publicado y aparecer en el explorador, y SHALL salir de la cola al instante.

#### Scenario: Aprobar
- **WHEN** el admin pulsa "Approve" (o `Shift+A`) en un pendiente
- **THEN** el post desaparece de la cola, queda publicado, el contador de pendientes baja y aparece un aviso con "Undo" que lo devuelve a la cola

#### Scenario: Fallo al aprobar
- **WHEN** la petición falla
- **THEN** el post vuelve a la cola y se avisa

### Requirement: Rechazar con motivo
El admin SHALL poder rechazar un pendiente indicando un motivo, elegido de una lista de motivos rápidos o escrito (máximo 500 caracteres). El motivo SHALL ser el que ve el autor al editar su post.

#### Scenario: Rechazo con motivo rápido
- **WHEN** el admin pulsa "Reject" (o `Shift+R`), elige "Broken link" y confirma
- **THEN** el post queda rechazado con ese motivo, sale de la cola y aparece un aviso con "Undo"

#### Scenario: Sin motivo
- **WHEN** el admin intenta rechazar sin ningún motivo
- **THEN** no se puede confirmar

### Requirement: Editar antes de aprobar
Desde la cola y la lista, el admin SHALL poder abrir cualquier post en `/submit/:id`. Al guardar un post que no es suyo, SHALL volver al panel, y el post SHALL conservar su estado.

#### Scenario: Corregir un título
- **WHEN** el admin edita el título de un pendiente y guarda
- **THEN** vuelve a la cola y el post sigue pendiente con el título corregido

### Requirement: Atajos de teclado en la cola
En la cola, `J`/`K` SHALL mover la selección entre pendientes, y `Shift+A`, `Shift+R` y `Shift+E` SHALL aprobar, rechazar y editar el seleccionado (con modificador, para no actuar por una tecla suelta; Ctrl no se usa porque Ctrl+A/R/E ya son del navegador). Una tecla suelta (A, R, E) no SHALL hacer nada. Los atajos no SHALL actuar mientras se escribe en un campo de texto o hay un diálogo abierto.

#### Scenario: Moderar con el teclado
- **WHEN** el admin pulsa `J` y después `Shift+A`
- **THEN** se aprueba el segundo pendiente

#### Scenario: Tecla suelta
- **WHEN** el admin pulsa `A` sin Shift
- **THEN** no ocurre nada

### Requirement: Gestión de todos los posts
`/admin/posts` SHALL listar todos los posts con su estado, categorías, autor, clics, destacado y fecha. SHALL permitir buscar por texto, filtrar por estado, categoría y autor, y ordenar por fecha, clics o título, con el estado en la URL. Por post SHALL permitir: abrir, editar, marcar o desmarcar como destacado, cambiar el estado (rechazar pide motivo) y borrar tras confirmar, borrando también sus imágenes.

#### Scenario: Destacar
- **WHEN** el admin pulsa la estrella de un post publicado
- **THEN** queda destacado y el explorador lo muestra como tal

#### Scenario: Borrar
- **WHEN** el admin confirma el borrado de un post
- **THEN** el post y sus imágenes desaparecen y deja de verse en el explorador

#### Scenario: Filtrar por autor
- **WHEN** el admin abre `/admin/posts` con el filtro de un autor
- **THEN** solo ve los posts de ese usuario y puede quitar el filtro

### Requirement: Relleno de favicons y miniaturas
`/admin/posts` SHALL indicar cuántos posts no tienen favicon o miniatura y SHALL permitir rellenarlos. Para cada post:
- La miniatura SHALL generarse a partir de su imagen.
- El favicon SHALL obtenerse de su web.

Ambos SHALL optimizarse y alojarse en el Storage de la app. El proceso SHALL mostrar su progreso, SHALL poder pararse y, al terminar, SHALL listar los posts que fallaron para reintentarlos. Un fallo en un post no SHALL detener el resto.

#### Scenario: Relleno completo
- **WHEN** el admin pulsa "Fill in" con 157 posts sin miniatura
- **THEN** ve el progreso, los posts reciben su miniatura y su favicon, y el aviso desaparece si no queda ninguno

#### Scenario: Web caída
- **WHEN** la web de un post no responde
- **THEN** ese post se marca como fallido y el proceso continúa con los demás

### Requirement: Contador de pendientes
Cambiar el estado desde la lista de posts SHALL mostrar el mismo aviso con "Undo". Para el admin, el header SHALL mostrar un indicador sobre el avatar cuando haya pendientes, y el menú SHALL mostrar cuántos hay junto a "Admin". Para los demás usuarios no SHALL hacerse esa consulta.

#### Scenario: Llega un pendiente
- **WHEN** hay 3 posts pendientes y el admin abre la app
- **THEN** ve el indicador en el avatar y "Admin 3" en el menú

### Requirement: Secciones del panel
El panel SHALL tener las pestañas Queue, Posts, Categories y Users, cada una con su URL (`/admin`, `/admin/posts`, `/admin/categories`, `/admin/users`), y SHALL cargar cada sección solo al abrirla.

#### Scenario: Cambiar de sección
- **WHEN** el admin pulsa la pestaña "Users"
- **THEN** la URL pasa a `/admin/users`, se marca la pestaña y se muestra la lista de usuarios

### Requirement: Limpieza de imágenes huérfanas
`/admin/posts` SHALL indicar cuántas imágenes del almacenamiento no usa ningún post, y cuánto ocupan, y SHALL permitir borrarlas tras confirmar. No SHALL contar ni borrar imágenes subidas hace menos de 24 horas, para no romper un envío en curso. Al terminar SHALL indicar cuántas se borraron y cuántas fallaron.

#### Scenario: Borrar huérfanas
- **WHEN** hay 12 imágenes sin post de hace más de un día y el admin confirma la limpieza
- **THEN** se borran las 12, el aviso desaparece y ninguna imagen en uso se toca

#### Scenario: Subida reciente
- **WHEN** un usuario acaba de subir una imagen en `/submit` y aún no ha guardado el post
- **THEN** esa imagen no cuenta como huérfana ni se borra
