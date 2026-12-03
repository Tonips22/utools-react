# link-metadata Specification

## Purpose

Define el servicio que obtiene de forma segura los metadatos (título, descripción, imagen y favicon) de una URL externa para autocompletar el alta de recursos.

## Requirements

### Requirement: Solo usuarios autenticados
El servicio SHALL rechazar las peticiones sin una sesión válida de la app.

#### Scenario: Sin sesión
- **WHEN** se llama sin token de usuario
- **THEN** responde 401 y no hace ninguna petición externa

### Requirement: Extracción de metadatos
Dada una URL http(s), el servicio SHALL devolver:
- La URL final tras redirecciones.
- El título: `og:title`, después `twitter:title` y después `<title>`.
- La descripción: `og:description`, después `twitter:description` y después `meta description`.
- La URL absoluta de la imagen: `og:image`, después `twitter:image`.
- La URL absoluta del mejor favicon: el `apple-touch-icon` o el `icon` de mayor tamaño y, si no hay ninguno, `/favicon.ico`.

El texto SHALL devolverse decodificado (entidades HTML), sin espacios sobrantes y recortado a los límites de la app (título 80 caracteres, descripción 300).

#### Scenario: Web típica
- **WHEN** se piden los metadatos de una web con etiquetas Open Graph
- **THEN** se devuelven título, descripción, imagen y favicon con URLs absolutas

#### Scenario: Rutas relativas
- **WHEN** la web declara `og:image` como `/img/og.png`
- **THEN** se devuelve resuelta contra la URL final

### Requirement: Descarga de imágenes a través del servicio
El servicio SHALL poder devolver los bytes de una imagen remota (la OG o el favicon) para que el navegador la optimice, porque la mayoría de webs no permiten descargarlas desde otro origen. Solo SHALL devolver contenido cuyo tipo sea imagen.

#### Scenario: No es una imagen
- **WHEN** la URL pedida devuelve HTML
- **THEN** responde con error y no reenvía el contenido

### Requirement: Protección frente a SSRF y abusos
El servicio SHALL:
- Aceptar solo `http` y `https`, en los puertos por defecto.
- Rechazar destinos en direcciones privadas, de loopback, link-local o reservadas, también tras resolver el DNS y en cada redirección.
- Seguir como máximo 3 redirecciones.
- Abortar a los 5 s.
- Leer como máximo 1 MB de HTML y 5 MB de imagen.

#### Scenario: Dirección interna
- **WHEN** se pide `http://127.0.0.1/` o un dominio que resuelve a `10.0.0.5`
- **THEN** responde con error sin conectar

#### Scenario: Redirección a red interna
- **WHEN** una web pública redirige a `http://169.254.169.254/`
- **THEN** la redirección se rechaza

#### Scenario: Web lenta
- **WHEN** la web no responde en 5 s
- **THEN** responde con un error de tiempo agotado
