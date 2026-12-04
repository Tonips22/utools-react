# Spec Delta

## Purpose

Asegura que la Política de privacidad y los Términos de Utools describen lo que la app hace de verdad con los datos y las cuentas de los usuarios.

## ADDED Requirements

### Requirement: Datos de cuenta y contenido en la privacidad
`/privacy` SHALL describir los datos de cuenta (email, nombre, avatar y proveedor de OAuth; fechas de alta y último acceso), los posts e imágenes enviados y los favoritos, y para qué se usan. SHALL indicar la fecha de última actualización.

#### Scenario: Usuario consulta qué se guarda de su cuenta
- **WHEN** un usuario lee `/privacy`
- **THEN** encuentra sus datos de cuenta, sus posts y sus favoritos con su uso, y la fecha de actualización es la del cambio

### Requirement: Datos de uso y proveedores en la privacidad
`/privacy` SHALL describir:
- El recuento de clics por post (agregado, sin identificar a quién).
- La analítica de Vercel, sin cookies.
- Lo que se guarda en el navegador: sesión, copia del catálogo y preferencias de vista.
- Los proveedores Supabase y Vercel.

No SHALL mencionar funciones que la app no tiene.

#### Scenario: Usuario consulta el seguimiento
- **WHEN** un usuario busca en `/privacy` qué se registra de su uso
- **THEN** encuentra los clics agregados, la analítica sin cookies y el almacenamiento local, y nada que la app no haga

### Requirement: Derechos y borrado
La Política de privacidad SHALL explicar cómo:
- Ver y editar los propios posts y favoritos (`/account`).
- Borrar la cuenta y todo su contenido desde `/account`, de forma inmediata e irreversible.
- Contactar para cualquier otra solicitud.

#### Scenario: Borrar mis datos
- **WHEN** un usuario busca cómo borrar sus datos
- **THEN** la política le indica el botón de `/account` y qué se borra

### Requirement: Términos al día
`/service` SHALL reflejar el funcionamiento actual:
- Los envíos pasan por revisión y pueden rechazarse con motivo.
- Hay un límite de 5 posts pendientes por usuario.
- El admin puede editar, destacar o borrar posts.
- El usuario puede borrar su cuenta.

SHALL indicar la fecha de última actualización.

#### Scenario: Post rechazado
- **WHEN** un usuario lee los Términos tras un rechazo
- **THEN** encuentra que los envíos se revisan, que el rechazo lleva motivo y que puede corregirlo y reenviarlo
