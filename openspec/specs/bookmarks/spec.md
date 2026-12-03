# bookmarks Specification

## Purpose

Define cómo se guardan y quitan recursos favoritos desde el catálogo.

## Requirements

### Requirement: Guardar un recurso
Cada tarjeta y fila del explorador SHALL tener un botón de guardar (icono de marcador) para guardar o quitar el recurso de favoritos, con su estado accesible (`aria-pressed`). El cambio SHALL verse al instante y SHALL deshacerse con un aviso si falla. Pulsarlo no SHALL abrir el recurso.

#### Scenario: Guardar
- **WHEN** un usuario con sesión pulsa guardar en una tarjeta
- **THEN** el marcador se rellena al instante y el recurso aparece en sus favoritos

#### Scenario: Error de red
- **WHEN** guardar falla
- **THEN** el marcador vuelve a su estado anterior y se avisa

### Requirement: Favoritos sin sesión
El botón de guardar SHALL verse también sin sesión. Al pulsarlo, SHALL llevar al login y, tras entrar, SHALL volver a la misma página con el recurso ya guardado.

#### Scenario: Visitante
- **WHEN** un visitante sin sesión pulsa guardar en "Squoosh"
- **THEN** va a `/login`; al iniciar sesión vuelve al explorador y "Squoosh" está guardado

### Requirement: Privacidad de los favoritos
Cada usuario SHALL ver y modificar solo sus propios favoritos.

#### Scenario: Favoritos ajenos
- **WHEN** un usuario consulta la tabla de favoritos
- **THEN** solo obtiene los suyos, y no puede crear ni borrar los de otro
