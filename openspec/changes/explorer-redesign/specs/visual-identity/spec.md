# Spec Delta

## Purpose
Define los elementos visuales compartidos por toda la app (fondo, botones y cursor) que la identifican como parte de tonygt.dev.

## ADDED Requirements

### Requirement: Fondo con grano
El fondo SHALL mostrar los gradientes de color en la parte superior y una capa de grano animado, sin descargar archivos adicionales. Con `prefers-reduced-motion`, el grano SHALL quedar estático.

#### Scenario: Movimiento reducido
- **WHEN** el sistema pide reducir el movimiento
- **THEN** el grano sigue visible pero no se anima

### Requirement: Variantes de botón
Los botones SHALL tener el hover de la app (escala + halo). El halo SHALL ser:
- Con degradado en `primary`.
- Verde plano en `success`.
- Rojo plano en `danger`.
- Gris plano en `neutral`.

El resto de elementos interactivos (pestañas, chips, menús, filas) SHALL usar un hover suave, sin escala ni halo.

#### Scenario: Botón de rechazar
- **WHEN** el ratón pasa por un botón `danger`
- **THEN** el botón crece ligeramente con un halo rojo

### Requirement: Cursor personalizado
En dispositivos con ratón, la app SHALL mostrar un cursor propio que acompaña al puntero del sistema. En táctil SHALL ocultarse. Con `prefers-reduced-motion` SHALL prescindir de la estela, la atracción y las partículas.

#### Scenario: Reposo
- **WHEN** el puntero no está sobre nada interactivo
- **THEN** el cursor es un punto con degradado situado arriba a la derecha de la punta; deja una estela corta al moverse y respira suavemente cuando el ratón se detiene

#### Scenario: Botones
- **WHEN** el puntero entra en un botón
- **THEN** el cursor se transforma en el contorno del botón, con el color de su variante, y el botón se desplaza ligeramente hacia el puntero

#### Scenario: Enlaces
- **WHEN** el puntero pasa por un enlace
- **THEN** el cursor crece un poco, se vuelve blanco y muestra una flecha ↗

#### Scenario: Tarjetas
- **WHEN** el puntero pasa por una tarjeta de recurso
- **THEN** el cursor crece y muestra "Open ↗"

#### Scenario: Campos de texto
- **WHEN** el puntero pasa por un campo de texto
- **THEN** el cursor se convierte en una barra vertical

#### Scenario: Clic
- **WHEN** el usuario hace clic
- **THEN** sale una ráfaga de partículas y una onda del color del elemento pulsado
