# user-management Specification

## Purpose

Da al admin una vista de quién usa Utools desde `/admin/users` y le permite conceder o retirar el rol de admin sin entrar en la base de datos.

## Requirements

### Requirement: Lista de usuarios
`/admin/users` SHALL listar todos los usuarios con avatar, nombre, email, proveedor de acceso, fecha de alta, último acceso, rol y número de posts publicados, pendientes y rechazados. SHALL permitir buscar por nombre o email y ordenar por alta, último acceso o número de posts. Solo el admin SHALL poder abrirla.

#### Scenario: Abrir la sección
- **WHEN** el admin abre `/admin/users`
- **THEN** ve a todos los usuarios, del alta más reciente a la más antigua, con su número de posts por estado

#### Scenario: Buscar
- **WHEN** el admin escribe "gmail" en la búsqueda
- **THEN** solo quedan los usuarios cuyo nombre o email lo contiene

### Requirement: Datos de usuarios protegidos
Los emails y datos de acceso de los usuarios SHALL estar disponibles solo para el admin, también llamando directamente a la API.

#### Scenario: Usuario normal por la API
- **WHEN** un usuario sin permisos pide la lista de usuarios a la API
- **THEN** la petición se rechaza sin devolver datos

### Requirement: Conceder y quitar admin
El admin SHALL poder conceder el rol de admin a otro usuario y quitárselo, tras confirmar. No SHALL poder quitarse el rol a sí mismo, para que la app no se quede sin admin. Solo un admin SHALL poder cambiar roles, también por la API.

#### Scenario: Conceder admin
- **WHEN** el admin concede el rol a un usuario y confirma
- **THEN** el usuario aparece como admin y, en su siguiente carga de la app, tiene acceso al panel

#### Scenario: Quitarse el rol a sí mismo
- **WHEN** el admin mira su propia fila
- **THEN** el control para quitar el rol no está disponible, y la API también lo rechaza

#### Scenario: Usuario normal intenta hacerse admin
- **WHEN** un usuario sin permisos intenta darse el rol de admin por la API
- **THEN** la petición se rechaza y su rol no cambia

### Requirement: Ver los posts de un usuario
Desde la fila de un usuario, el admin SHALL poder ir a la lista de posts filtrada por ese autor.

#### Scenario: Posts de un autor
- **WHEN** el admin pulsa el número de posts de un usuario
- **THEN** se abre `/admin/posts` mostrando solo los posts de ese usuario
