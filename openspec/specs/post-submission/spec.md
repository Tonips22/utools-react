# post-submission Specification

## Purpose

Define cómo un usuario con sesión crea y edita recursos del catálogo, desde pegar la URL hasta que el post queda publicado o pendiente de revisión.

## Requirements

### Requirement: Acceso al formulario
Crear (`/submit`) y editar (`/submit/:id`) SHALL requerir sesión. Un usuario solo SHALL poder editar sus propios posts; el admin, cualquiera. Con sesión, SHALL haber un acceso visible para añadir un recurso desde la página principal.

#### Scenario: Sin sesión
- **WHEN** un visitante sin sesión abre `/submit`
- **THEN** se le lleva a `/login` y, tras iniciar sesión, vuelve a `/submit`

#### Scenario: Post ajeno
- **WHEN** un usuario abre `/submit/:id` de un post que no es suyo
- **THEN** ve un mensaje de que no existe o no tiene acceso, sin el formulario

### Requirement: Autocompletado desde la URL
Al introducir una URL válida, el formulario SHALL pedir sus metadatos y rellenar el título, la descripción, la imagen y el favicon. Los campos que el usuario ya haya escrito a mano no SHALL sobrescribirse.

#### Scenario: Web con Open Graph
- **WHEN** el usuario pega `https://example.com` y la web declara título, descripción e imagen OG
- **THEN** en unos segundos se rellenan los campos y aparece la imagen en la vista previa

#### Scenario: Metadatos no disponibles
- **WHEN** la web no responde, tarda demasiado o no tiene metadatos
- **THEN** se avisa sin bloquear y el usuario puede rellenar los campos a mano

#### Scenario: Campos editados a mano
- **WHEN** el usuario ya escribió un título y luego cambia la URL
- **THEN** su título se conserva

### Requirement: Detección de duplicados
Al introducir la URL, el formulario SHALL avisar si ya existe en el catálogo publicado un recurso con la misma URL normalizada (sin protocolo, `www`, fragmento ni barra final, y sin distinguir mayúsculas), con enlace al existente. Si la BD rechaza el guardado por duplicado, SHALL mostrarse el mismo aviso.

#### Scenario: URL repetida
- **WHEN** el usuario pega `http://www.Squoosh.app/`
- **THEN** se avisa de que "Squoosh" ya está en Utools y no se puede enviar

### Requirement: Imagen del recurso
Cada recurso SHALL tener imagen. Puede venir de la imagen OG o de una imagen propia (seleccionada, arrastrada o pegada desde el portapapeles), que sustituye a la OG. La imagen SHALL redimensionarse y comprimirse en el navegador antes de subirse, generando una versión de 800 px y una miniatura de 400 px. El favicon, si existe, SHALL guardarse como imagen de 64 px. Todo se aloja en el Storage de la app.

#### Scenario: Imagen propia
- **WHEN** el usuario arrastra una imagen de 3 MB
- **THEN** se muestra optimizada en la vista previa, con el peso final, y sustituye a la OG

#### Scenario: Pegar una captura
- **WHEN** el usuario copia una captura de pantalla y pulsa "Paste image" o Ctrl+V en la página
- **THEN** la captura se optimiza y sustituye a la OG; si el portapapeles no tiene imagen, se avisa y Ctrl+V sobre un campo de texto sigue pegando texto

#### Scenario: Sin imagen
- **WHEN** no hay imagen OG ni propia
- **THEN** no se puede enviar y se indica que falta la imagen

### Requirement: Validación
El título SHALL tener entre 1 y 80 caracteres, la descripción como máximo 300, la URL SHALL ser http(s) y SHALL elegirse entre 1 y 3 categorías. Los errores SHALL mostrarse junto a su campo.

#### Scenario: Cuarta categoría
- **WHEN** ya hay 3 categorías elegidas
- **THEN** el resto se muestran deshabilitadas

### Requirement: Vista previa en vivo
El formulario SHALL mostrar cómo quedará la tarjeta en el explorador, actualizada mientras se escribe.

#### Scenario: Escribir el título
- **WHEN** el usuario cambia el título
- **THEN** la tarjeta de la vista previa lo refleja al instante

### Requirement: Publicación según el rol
Al guardar, un admin SHALL publicar directamente; un usuario SHALL enviar a revisión (estado pendiente) y se le SHALL indicar. Si el usuario ya tiene 5 posts pendientes, SHALL explicarse el límite.

#### Scenario: Usuario normal
- **WHEN** un usuario envía un recurso válido
- **THEN** queda pendiente y se le confirma que lo revisará el admin

#### Scenario: Admin
- **WHEN** el admin envía un recurso válido
- **THEN** queda publicado y aparece en el explorador

### Requirement: Editar un post rechazado
Al editar un post rechazado, el formulario SHALL mostrar el motivo del rechazo. Al guardar los cambios, el post SHALL volver a revisión.

#### Scenario: Corrección tras rechazo
- **WHEN** el autor abre un post rechazado con motivo "Broken link"
- **THEN** ve el motivo destacado, corrige la URL, guarda y el post pasa a pendiente

### Requirement: Guardado seguro de imágenes
Si guardar falla, las imágenes recién subidas SHALL borrarse. Al sustituir una imagen, la anterior SHALL borrarse solo después de guardar con éxito.

#### Scenario: Fallo al guardar
- **WHEN** la BD rechaza el post después de subir la imagen
- **THEN** la imagen subida se borra y el post anterior (si se editaba) queda intacto
