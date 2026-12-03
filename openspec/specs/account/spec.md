# account Specification

## Purpose

Define la página de cuenta del usuario: su perfil, la gestión de sus posts y favoritos, el cierre de sesión y el borrado de la cuenta.

## Requirements

### Requirement: Página de cuenta
`/account` SHALL requerir sesión y SHALL mostrar:
- El avatar, el nombre, el email, los proveedores conectados y la fecha de alta.
- Los contadores de posts publicados, pendientes y rechazados.

#### Scenario: Sin sesión
- **WHEN** un visitante sin sesión abre `/account`
- **THEN** se le lleva a `/login` y, tras entrar, vuelve a `/account`

### Requirement: Rutas antiguas
Las rutas `/dashboard`, `/dashboard/my-posts` y `/dashboard/profile` SHALL redirigir a `/account`, y `/dashboard/admin` a `/admin`.

#### Scenario: Enlace antiguo
- **WHEN** alguien abre `/dashboard/my-posts`
- **THEN** llega a `/account`

### Requirement: Mis posts
La pestaña "My posts" SHALL listar todos los posts del usuario con su estado y fecha, y SHALL permitir filtrarlos por estado (todos, publicados, pendientes, rechazados) desde la URL (`?status=`). Cada post SHALL poder editarse (`/submit/:id`) y borrarse tras confirmarlo. Los publicados SHALL poder abrirse. Los rechazados SHALL mostrar el motivo.

#### Scenario: Filtrar pendientes
- **WHEN** el usuario elige "Pending"
- **THEN** solo ve sus posts pendientes y la URL lo refleja

#### Scenario: Borrar un post
- **WHEN** el usuario confirma el borrado de un post
- **THEN** el post y sus imágenes desaparecen y los contadores se actualizan

#### Scenario: Sin posts
- **WHEN** el usuario no tiene posts
- **THEN** ve un estado vacío con un acceso a "Add tool"

### Requirement: Favoritos en la cuenta
La pestaña "Saved" (`?tab=saved`) SHALL listar los recursos que el usuario ha guardado, con el mismo aspecto que la lista del explorador.

#### Scenario: Sin favoritos
- **WHEN** el usuario no ha guardado nada
- **THEN** ve cómo guardar recursos con el botón de guardar

### Requirement: Borrar la cuenta
El usuario SHALL poder borrar su cuenta desde `/account`, tras escribir `DELETE` para confirmar. Se SHALL borrar su usuario, su perfil, sus favoritos, todos sus posts (también los publicados) y sus imágenes, y se SHALL cerrar la sesión. Un admin no SHALL poder borrar su propia cuenta.

#### Scenario: Usuario borra su cuenta
- **WHEN** el usuario escribe `DELETE` y confirma
- **THEN** su cuenta y sus datos desaparecen, se cierra la sesión y vuelve a la portada

#### Scenario: Confirmación incompleta
- **WHEN** el texto escrito no es `DELETE`
- **THEN** el botón de borrar sigue deshabilitado

#### Scenario: Admin
- **WHEN** el admin intenta borrar su cuenta
- **THEN** se le indica que no es posible y no se borra nada

### Requirement: Cerrar sesión
`/account` y el menú de cuenta SHALL permitir cerrar la sesión tras confirmarlo.

#### Scenario: Cerrar sesión
- **WHEN** el usuario confirma "Sign out"
- **THEN** la sesión se cierra y vuelve a la portada
