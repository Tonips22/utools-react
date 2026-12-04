# Spec Delta

## MODIFIED Requirements

### Requirement: Cola de moderación
`/admin` SHALL listar los posts pendientes del más antiguo al más reciente. De cada uno SHALL mostrar la imagen, el título, la descripción, el dominio con enlace a la web, las categorías, la fecha de envío y el autor (avatar y nombre, o "Deleted user" si ya no existe). Sin pendientes, SHALL mostrar que la cola está vacía.

#### Scenario: Cola vacía
- **WHEN** no hay posts pendientes
- **THEN** se muestra "All caught up" y un acceso a la lista de posts

#### Scenario: Autor del pendiente
- **WHEN** un usuario llamado "Ana" envía un post
- **THEN** en la cola aparece con el avatar y el nombre de Ana junto a la fecha de envío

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

## ADDED Requirements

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
