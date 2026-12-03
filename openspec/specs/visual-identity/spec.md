# visual-identity Specification

## Purpose

Define los elementos visuales compartidos por toda la app (fondo, botones y cursor) que la identifican como parte de tonygt.dev.

## Requirements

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
En dispositivos con ratón, la app SHALL mostrar un cursor propio que acompaña al puntero del sistema, también por encima de los diálogos modales. En táctil SHALL ocultarse. Con `prefers-reduced-motion` SHALL prescindir de la estela, la atracción y las partículas.

#### Scenario: Reposo
- **WHEN** el puntero no está sobre nada interactivo
- **THEN** el cursor es un punto con degradado situado arriba a la derecha de la punta; deja una estela corta al moverse y respira suavemente cuando el ratón se detiene

#### Scenario: Botones
- **WHEN** el puntero entra en un botón o en el avatar del menú de cuenta
- **THEN** el cursor se transforma en su contorno y el elemento se desplaza ligeramente hacia el puntero. El contorno es blanco translúcido en los botones normales y del color de la variante en los de acción (verde, rojo o gris)

#### Scenario: Enlaces y tarjetas
- **WHEN** el puntero pasa por un enlace a otra web o por una tarjeta de recurso
- **THEN** el cursor crece y muestra "Open ↗" sobre un círculo blanco translúcido, sin degradado

#### Scenario: Campos de texto
- **WHEN** el puntero pasa por un campo de texto
- **THEN** el cursor se convierte en una barra vertical centrada en la punta

#### Scenario: Otros elementos interactivos
- **WHEN** el puntero pasa por un enlace interno (p. ej. "← Utools" o "Edit"), una pestaña, un filtro o un selector
- **THEN** el cursor es el "puntero transparente": un anillo blanco mediano, sin relleno, centrado en la punta

#### Scenario: Diálogos modales
- **WHEN** hay un diálogo abierto (confirmar, rechazar, borrar cuenta)
- **THEN** el cursor se ve por encima del diálogo y sus botones de acción tienen el mismo comportamiento que el resto

#### Scenario: Clic
- **WHEN** el usuario hace clic
- **THEN** sale una ráfaga de partículas y una onda blancas (verdes, rojas o grises en los botones de acción)
