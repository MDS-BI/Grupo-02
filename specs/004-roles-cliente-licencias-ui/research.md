# Research — Feature `004-roles-cliente-licencias-ui`

**Feature**: `specs/004-roles-cliente-licencias-ui/spec.md`  
**Rama**: `006-roles-cliente-licencias-ui`  
**Fecha**: 2026-11-29  
**Estado**: Phase 0 completada; todas las decisiones quedan resueltas para Phase 1.

## 1. ¿Dónde persistir Licencias Médicas y evaluaciones del Cliente?

**Decisión**: Añadir dos claves nuevas y aditivas: `erp_base_module:licencias_medicas` y `erp_base_module:evaluaciones_cliente`. Mantener intactas las siete claves existentes y no usar custom fields de `RRHH_CONFIG` para estas colecciones.

**Rationale**: Las licencias son registros temporales multiples por trabajador (fechas, tipo de reposo y estado), por lo que no caben en un único custom field de `Entity`. Las evaluaciones del Cliente son anónimas y por departamento, mientras que `erp_base_module:documents` exige `entity_id` y representa medición de productividad; reutilizarlo violaría FR-009 y FR-019. `specs/003` prohibía nuevas claves para ese incremento, pero `004` incorpora explícitamente dos entidades nuevas y debe superar esa restricción de forma documentada.

**Alternatives considered**:
- Guardar licencias como custom fields en `Entity`: rechazado porque solo permite un estado simple y pierde historial de fechas.
- Guardar evaluaciones Cliente en `documents`: rechazado porque exige trabajador, contamina mediciones y rompe el alcance de Jefe de Turno/Barista.
- Guardar ambas colecciones dentro de `rol_activo`: rechazado porque mezcla preferencias de UI con datos de negocio.

## 2. ¿Cómo integrar el rol Cliente sin romper la matriz existente?

**Decisión**: Extender `ROLES`/`ROLE_OPTIONS` con `cliente` y la etiqueta «Cliente / Evaluación de atención»; ampliar `allowedModules()` para que `cliente` solo reciba `client`, `administrador` pueda consultar `client` en modo agregado, y supervisor/barista no lo reciban. `canPerform()` añade `client:rate` solo para `cliente` y `license:write` solo para `administrador`. Al seleccionar Cliente se fuerza la navegación a la vista `client`.

**Rationale**: La matriz vigente en `src/roles.js:62-74` ya centraliza módulos y acciones; extenderla preserva los flujos de Administrador y Jefe de Turno y evita un segundo sistema de permisos. La vista única del Cliente se garantiza ocultando `dashboard` y todas las vistas operativas (FR-007).

**Alternatives considered**:
- Crear un selector paralelo para Cliente: rechazado porque fragmentaría el estado persistido y contradeciría FR-001.
- Dar al Cliente acceso al panel: rechazado porque expondría personal, mediciones o licencias.
- No mostrar la vista al Administrador: rechazado porque el rol administrativo debe poder ver los datos agregados sin editarlos.

## 3. ¿Cuándo preseleccionar al trabajador del Barista?

**Decisión**: Preselección basada en transición de rol y en validez de la selección persistida, no en cada render. Al entrar a `barista` (cambio de selector, arranque con rol guardado o recuperación tras licencia), se conserva `baristaEntityId` si apunta a un trabajador activo y disponible; si no, se sustituye por `firstAvailableWorker()`. Una elección manual válida permanece hasta cambiar de rol o dejar de estar disponible.

**Rationale**: `handleRoleChange()` en `src/app.js:1025-1039` lee el selector de trabajador, que está oculto fuera del rol Barista, por lo que hoy queda vacío. Calcular la preselección desde el estado persistido y la disponibilidad evita depender del DOM y cumple FR-003/FR-004 sin alterar datos de negocio.

**Alternatives considered**:
- Preseleccionar en cada render: rechazado porque sobrescribiría elecciones manuales.
- Preseleccionar solo en el primer arranque: rechazado porque no cubre cambios repetidos de rol (FR-002, SC-001).
- Elegir siempre al trabajador con más mediciones: rechazado porque FR-003 exige el primero disponible en el orden de Personal.

## 4. ¿Cómo derivar y exponer la disponibilidad?

**Decisión**: La disponibilidad es un estado calculado, no persistido. Se deriva de `estadoLaboral`, de la existencia de una licencia con `estado === 'autorizada'` cuyo periodo incluya la fecha actual, y de `tipoReposo`. Precedencia: `Inactivo` > `No disponible — Licencia médica` (reposo total) > `Jornada reducida — Licencia médica` (reposo parcial) > `Disponible`. Las licencias pendientes, rechazadas y finalizadas no cambian el estado. `firstAvailableWorker()` excluye `Inactivo` y `No disponible`, pero incluye jornada reducida con advertencia.

**Rationale**: US7 exige conocer ausencias y tramitación sin convertirlas en indicador de productividad (`specs/002/spec.md:388-399`). Derivar el estado evita banderas desincronizadas y garantiza que Personal, Asignaciones y panel muestren exactamente el mismo valor (SC-005).

**Alternatives considered**:
- Persistir un flag `disponible` en `Entity`: rechazado por riesgo de desincronización y por modificar el esquema existente.
- Marcar Inactivo automáticamente durante la licencia: rechazado porque destruiría el estado laboral real y rompería el historial.
- Excluir también el reposo parcial de la preselección: rechazado porque US7 indica que el reposo parcial solo reduce la jornada.

## 5. ¿Cómo compactar la ayuda de la barra de rol?

**Decisión**: Sustituir el texto único y concatenado de `HELP_TEXT['role-select']` por un mapa `ROLE_HELP` con cuatro textos breves, uno por rol, renderizados en un elemento dedicado `#role-help` dentro de `#role-controls`. El texto general de `data-help="role-select"` se reduce a una frase neutra sobre el carácter demostrativo. En cada cambio de rol se actualiza solo `#role-help`.

**Rationale**: `src/components/help-text.js:2` contiene hoy una descripción larga con los tres roles, y `applyHelpText()` la inyecta como hermano del selector; por eso la barra se aprieta. Un elemento dedicado permite verificar «exactamente una descripción activa» (FR-017, SC-007) sin eliminar el resto de ayudas contextuales.

**Alternatives considered**:
- Mantener un texto concatenado y recortarlo: rechazado porque sigue mostrando otros roles y puede perder información.
- Usar `title`/tooltip: rechazado porque no satisface FR-017 de ayuda visible.
- Crear una vista de ayuda separada: rechazado porque no compacta la barra ni es inmediata.

## 6. ¿Cómo precargar los datos nuevos sin duplicar ni sobrescribir?

**Decisión**: Separar la precarga base de la precarga de esta feature. `needsCoreDemoSeed()` conserva la comprobación actual de las seis colecciones de negocio. `seedFeatureDemoDataIfEmpty()` se ejecuta después y siembra evaluaciones Cliente solo si la clave correspondiente está vacía, y licencias solo si la clave está vacía y existen trabajadores a los que referenciar. La recarga manual (`force: true`) solicita confirmación y limpia también las dos claves nuevas para evitar licencias huérfanas tras regenerar trabajadores.

**Rationale**: `seedDemoDataIfEmpty()` en `src/storage.js:1147-1150` solo mira las colecciones base; una instalación con trabajadores existentes tendría la vista Cliente vacía si se exigiera dataset base vacío. La siembra independiente cumple FR-008/FR-022 y SC-004 sin tocar datos del usuario.

**Alternatives considered**:
- Incluir las claves nuevas en `needsDemoSeed()`: rechazado porque impediría precargar la vista Cliente en instalaciones con datos previos.
- No sembrar licencias: rechazado porque SC-004 y la demostración de US7 requieren estados observables sin escribir datos reales.
- Sembrar licencias con IDs fijos: rechazado porque la recarga manual regenera `entity_id`; se usan referencias a trabajadores existentes.

## 7. ¿Cómo se bloquean las acciones y se evita información clínica?

**Decisión**: Los guardianes de acción se centralizan en `canPerform()`/`assertCanEditLicense()` y se invocan antes de cualquier escritura. El formulario de licencia no incluye campo libre; el validador rechaza claves no permitidas o texto con términos clínicos explícitos (diagnóstico, enfermedad, examen, tratamiento, antecedente) y muestra un mensaje operativo. La medición nueva se bloquea cuando el trabajador tiene reposo total autorizado vigente en el periodo; el reposo parcial solo se anuncia.

**Rationale**: FR-014 y FR-020 exigen bloqueo con mensaje claro y sin cambios parciales; US7 permite solo datos operativos. Reutilizar los guardianes existentes evita duplicar reglas entre UI y persistencia.

**Alternatives considered**:
- Confiar solo en ocultar botones: rechazado porque FR-020 exige bloqueo ante invocación directa.
- Añadir un campo de observaciones clínicas: rechazado por privacidad y por FR-011.
- Bloquear también al reposo parcial: rechazado porque US7 lo define como reducción de jornada, no ausencia total.

## 8. ¿Cómo verificar la feature?

**Decisión**: Ampliar pruebas unitarias de `roles.js`, disponibilidad, licencias, ratings y semillas; actualizar los dos tests que hoy esperan exactamente tres roles (`tests/integration/role-access.test.js:110-120`, `tests/integration/relabeling.test.js:96-110`); añadir pruebas de integración dedicadas para Cliente, licencias y encabezado. La verificación visual de compactación se complementa con aserciones de clase/visibilidad, porque JSDOM no mide solapamiento real.

**Rationale**: La constitución exige cobertura automática de cambios de comportamiento y regresiones explícitas. La línea base es 21 archivos / 218 pruebas en verde, por lo que cualquier fallo nuevo es atribuible a esta feature.

**Alternatives considered**:
- Solo pruebas manuales: rechazado por la constitución y por el riesgo de regresión en la matriz de roles.
- Un único test de integración grande: rechazado porque dificulta aislar la causa de fallos de permisos, persistencia y UI.
