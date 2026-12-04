# Spec Delta

## Purpose

Define el contrato público de la base de datos de Utools (nombres de tablas, columnas y funciones expuestas por la API) para que el código no tenga que traducir nombres y no queden objetos sin uso.

## ADDED Requirements

### Requirement: Nombres en inglés
Las tablas expuestas por la API SHALL usar nombres de columna en inglés:
- `posts`: `title`, `description`, `image`, `url`, `status`, `user_id`.
- `categories`: `name`.

Ninguna columna, restricción, índice ni función pública SHALL conservar los nombres en español (`titulo`, `descripcion`, `imagen`, `enlace`, `estado`, `usuario_id`, `nombre`).

#### Scenario: Leer el catálogo
- **WHEN** un cliente pide `posts?select=id,title,url,status`
- **THEN** recibe los posts publicados con esos campos

#### Scenario: Nombre antiguo
- **WHEN** un cliente pide `posts?select=titulo`
- **THEN** la API responde con un error de columna inexistente

### Requirement: Reglas de datos intactas
Tras el cambio de nombres, las reglas de datos SHALL comportarse igual que antes:
- Los usuarios normales envían a revisión.
- Máximo 5 pendientes y 3 categorías por post.
- URLs únicas por su clave normalizada.
- Contador de clics solo en publicados.
- Las RLS dan acceso a los posts propios y a los publicados.
- Funciones del panel solo para el admin.

#### Scenario: Usuario envía un post
- **WHEN** un usuario normal crea un post con `status = 'published'`
- **THEN** el post se guarda como `pending`

#### Scenario: URL repetida
- **WHEN** alguien crea un post con `url = 'https://www.squoosh.app/'` y ya existe `https://squoosh.app`
- **THEN** la BD lo rechaza por duplicado

### Requirement: Sin objetos obsoletos
La BD no SHALL exponer funciones ni políticas que la app no usa: la función `search_posts` SHALL desaparecer y cada permiso de Storage del bucket de imágenes SHALL estar definido una sola vez.

#### Scenario: Función retirada
- **WHEN** un cliente llama a `rpc/search_posts`
- **THEN** la API responde que la función no existe
