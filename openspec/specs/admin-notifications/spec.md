# admin-notifications Specification

## Purpose

Avisa al admin por email cuando hay un post esperando revisión, para que no tenga que abrir la app para enterarse.

## Requirements

### Requirement: Email al recibir un post
Cuando un usuario que no es admin envía un post nuevo, o reenvía uno rechazado tras editarlo, el sistema SHALL enviar un email a la dirección configurada del admin. El email SHALL incluir el título, el dominio, la descripción, el autor y un enlace a la cola de moderación. Los posts del propio admin no SHALL generar email.

#### Scenario: Post nuevo
- **WHEN** un usuario envía "Squoosh" para revisión
- **THEN** el admin recibe un email con el título, el dominio, la descripción, el autor y un enlace a `/admin`

#### Scenario: Post del admin
- **WHEN** el admin publica un post
- **THEN** no se envía ningún email

### Requirement: El aviso no bloquea el envío
Un fallo al enviar el email SHALL NOT impedir ni retrasar visiblemente el envío del post, y el usuario no SHALL ver ningún error por ello.

#### Scenario: Servicio de email caído
- **WHEN** el servicio de email falla al enviar un post
- **THEN** el post queda pendiente igualmente y el usuario ve la confirmación normal

### Requirement: Avisos solo legítimos
El aviso SHALL enviarse solo a petición de un usuario con sesión, solo para un post suyo que esté pendiente y que haya cambiado hace poco. Un mismo post no SHALL generar más de un email en 10 minutos.

#### Scenario: Petición repetida
- **WHEN** se pide el aviso del mismo post dos veces seguidas
- **THEN** solo se envía un email

#### Scenario: Post ajeno
- **WHEN** un usuario pide el aviso de un post que no es suyo
- **THEN** la petición se rechaza sin enviar nada

### Requirement: Sin email configurado
Sin las credenciales del servicio de email (por ejemplo, en local), el sistema SHALL registrar el contenido del email en lugar de enviarlo y SHALL responder como si se hubiera enviado.

#### Scenario: Desarrollo local
- **WHEN** se envía un post con Supabase en local
- **THEN** el email aparece en el log de la función y no se envía nada
