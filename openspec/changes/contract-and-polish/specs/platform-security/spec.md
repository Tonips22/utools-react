# Spec Delta

## Purpose

Recoge los requisitos de seguridad de Utools en BD, Storage, Edge Functions y cabeceras HTTP, para que cualquier cambio futuro pueda comprobarse contra ellos.

## ADDED Requirements

### Requirement: Acceso anónimo de solo lectura
Un visitante sin sesión SHALL poder:
- Leer los posts publicados, sus categorías y la lista de categorías.
- Registrar un clic en un post publicado.

No SHALL poder escribir en ninguna tabla ni leer posts no publicados, perfiles o favoritos.

#### Scenario: Anónimo intenta crear un post
- **WHEN** un cliente sin sesión envía un `insert` a `posts`
- **THEN** la API lo rechaza por permisos

#### Scenario: Anónimo lee pendientes
- **WHEN** un cliente sin sesión pide `posts?status=eq.pending`
- **THEN** recibe una lista vacía

### Requirement: Perfiles protegidos
Cada usuario SHALL poder leer solo su propio perfil. Ningún cliente SHALL poder crear, borrar ni modificar perfiles directamente: se crean al registrarse y el rol de admin solo cambia mediante la función del panel. Las cuentas se borran con la función de borrado de cuenta.

#### Scenario: Usuario intenta borrar su perfil
- **WHEN** un usuario envía un `delete` a `profiles` con su propio id
- **THEN** la API lo rechaza y el perfil sigue existiendo

### Requirement: Funciones privilegiadas
Toda función que se ejecuta con privilegios de su dueño:
- SHALL fijar su ruta de búsqueda.
- SHALL comprobar dentro quién la llama: solo el admin, o solo el propio usuario.
- No SHALL poder ejecutarla el rol anónimo salvo que esté pensada para él (`register_click`, `is_admin`).

#### Scenario: Revisión de funciones
- **WHEN** se listan las funciones `security definer` del esquema público
- **THEN** todas tienen `search_path` fijo y ninguna de las de admin es ejecutable por `anon`

### Requirement: Storage por carpetas
En el bucket de imágenes:
- Cada usuario SHALL poder subir, actualizar y borrar solo en su carpeta.
- El admin SHALL poder leer y borrar cualquier archivo.
- La lectura pública de las imágenes SHALL ser por URL pública, sin listar el bucket.

#### Scenario: Subida en carpeta ajena
- **WHEN** un usuario sube un archivo a la carpeta de otro usuario
- **THEN** Storage lo rechaza

### Requirement: Edge Functions con sesión
Las Edge Functions de la app SHALL exigir un usuario con sesión válida y SHALL rechazar la clave anónima. `fetch-metadata` SHALL además seguir bloqueando destinos de red privados.

#### Scenario: Llamada anónima
- **WHEN** se llama a una Edge Function de la app con la clave anónima
- **THEN** responde 401 sin hacer nada

### Requirement: Cabeceras HTTP
Todas las respuestas de la web SHALL incluir:
- Content-Security-Policy, que solo permita scripts propios y conexiones a Supabase.
- HSTS.
- `X-Content-Type-Options: nosniff`.
- Referrer-Policy.
- Permissions-Policy.
- Bloqueo de iframes ajenos.

#### Scenario: Cabeceras en producción
- **WHEN** se pide `https://utools.tonygt.dev/` y `/admin`
- **THEN** ambas respuestas llevan esas cabeceras y la consola no muestra violaciones de CSP en el uso normal
