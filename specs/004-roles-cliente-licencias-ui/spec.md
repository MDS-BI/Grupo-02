# Feature Specification: Roles completos, licencias médicas e interfaz compacta de cafetería

**Feature Branch**: `006-roles-cliente-licencias-ui`

**Created**: 2026-11-29

**Status**: Implementado y verificado

**Input**: User description: "Actualiza las especificaciones en specs/ para completar los roles y pulir la interfaz de la cafetería sin romper lo existente: (1) preseleccionar automáticamente el primer trabajador disponible al cambiar al rol Barista/Trabajador para que el panel muestre inmediatamente sus indicadores sin quedar en 0, y ocultar/bloquear en el menú lateral y en Acciones rápidas los accesos administrativos (Nuevo personal, Áreas de trabajo, Asignaciones, Cargar datos) cuando el rol sea Barista/Trabajador; (2) incorporar el rol Cliente (consulta y evaluación de atención por departamento: Barra, Cocina, Salón) con datos simulados precargados, textos auto-explicativos y acceso restringido solo a su vista; (3) integrar de forma visible en la gestión de Personal y Asignaciones el registro y estado de Licencias Médicas (US7), mostrando cuándo un trabajador está con licencia médica y cómo afecta su disponibilidad en el panel; y (4) compactar el encabezado superior (barra de rol activo) para que la descripción de ayuda muestre dinámicamente solo la del rol seleccionado sin apretar la barra superior."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Barista ve su desempeño desde el primer cambio de rol (Priority: P1)

Una persona cambia al rol "Barista / Trabajador (Solo lectura)" y, sin tener que elegir nada más, ve en el panel los indicadores reales del primer trabajador disponible. Además, los accesos de gestión desaparecen del menú lateral y de "Acciones rápidas", de modo que no pueda crear personal, modificar áreas, revisar asignaciones ni cargar datos.

**Why this priority**: Hoy el panel queda en cero o vacío hasta que se elige manualmente un trabajador, y los accesos administrativos siguen siendo visibles; ambos problemas hacen que el rol parezca roto y expongan acciones fuera de su alcance.

**Independent Test**: Cambiar al rol Barista/Trabajador desde el estado inicial y comprobar que hay un trabajador preseleccionado, que sus indicadores son los suyos y que los cuatro accesos administrativos no aparecen ni se pueden ejecutar.

**Responsable:** Daphnne Hidalgo.

**Acceptance Scenarios**:

1. **Given** el rol Administrador/Gerente activo y varios trabajadores disponibles, **When** se cambia al rol Barista/Trabajador, **Then** se preselecciona automáticamente el primer trabajador disponible según el orden existente de Personal y el panel muestra inmediatamente sus indicadores reales, sin un estado de cero ni un mensaje que pida elegir trabajador (FR-003, FR-013, FR-015).
2. **Given** el rol Barista/Trabajador activo con un trabajador válido elegido manualmente, **When** se cambia a otro rol y se vuelve al rol Barista/Trabajador, **Then** se conserva esa elección si sigue siendo válida y disponible; la preselección automática no se repite sobre una elección manual correcta y no se modifica ningún dato de negocio (FR-002, FR-004, FR-019).
3. **Given** el rol Barista/Trabajador activo, **When** se revisan el menú lateral y "Acciones rápidas", **Then** no aparecen "Nuevo personal", "Áreas de trabajo", "Asignaciones"/"Asignaciones de área" ni "Cargar datos"/"Cargar datos de demostración", y solo quedan accesos permitidos para el rol (FR-005).
4. **Given** un acceso administrativo oculto para Barista/Trabajador, **When** se intenta abrir o ejecutar por otro medio, **Then** la acción se bloquea, se explica que el rol es de solo lectura y no se guarda ningún cambio parcial (FR-020).
5. **Given** ningún trabajador disponible, o un trabajador seleccionado sin mediciones registradas, **When** se abre el panel con el rol Barista/Trabajador, **Then** se muestra una explicación clara del estado y del siguiente paso permitido, en lugar de presentar indicadores ficticios en cero (FR-006, FR-021).

---

### User Story 2 - Cliente consulta y evalúa la atención por departamento (Priority: P1)

Una persona selecciona el rol "Cliente / Evaluación de atención", entra a una única vista auto-explicativa, consulta datos simulados de atención de Barra, Cocina y Salón, y registra una evaluación sencilla del servicio. No ve personal, productividad, licencias ni acciones de gestión.

**Why this priority**: El rol Cliente es solicitado explícitamente y debe aportar valor por sí mismo: permite entender y evaluar la atención sin exponer información operativa que no le corresponde.

**Independent Test**: Seleccionar el rol Cliente, ver los tres departamentos con datos precargados, registrar una evaluación de uno de ellos y comprobar que no existe acceso a ninguna otra vista ni dato de trabajadores.

**Responsable:** Daphnne Hidalgo.

**Acceptance Scenarios**:

1. **Given** el selector de rol, **When** se elige "Cliente / Evaluación de atención", **Then** el rol activo se muestra de forma visible y la única vista habilitada es la de atención al cliente; el resto de vistas y acciones están ocultas o bloqueadas (FR-001, FR-007).
2. **Given** la vista del Cliente con datos previos de atención inexistentes, **When** se abre por primera vez, **Then** aparecen datos simulados para Barra, Cocina y Salón; al volver a abrir la aplicación no se duplican ni se sobrescriben evaluaciones ya registradas (FR-008, FR-022).
3. **Given** un departamento con datos simulados, **When** la persona consulta su atención y registra una evaluación de 1 a 5 con comentario opcional, **Then** la evaluación queda asociada al departamento, se muestra una confirmación comprensible y en ningún momento se identifica a un trabajador individual (FR-009).
4. **Given** la vista del Cliente, **When** se leen sus textos de ayuda, **Then** explican qué significan Barra, Cocina y Salón, cómo interpretar la escala de 1 a 5, que los datos son ficticios y que la evaluación es una demostración anónima; la terminología coincide con la del resto del producto (FR-010, FR-021).
5. **Given** el rol Cliente activo, **When** se intenta abrir Personal, Asignaciones, mediciones, historial de productividad, licencias o cualquier acción administrativa, **Then** el acceso se bloquea con un mensaje claro y no se produce ningún cambio (FR-007, FR-020).

---

### User Story 3 - Licencias médicas visibles y su efecto en la disponibilidad (Priority: P1)

Una persona responsable registra una licencia médica ficticia desde Personal, la ve reflejada en Asignaciones y comprueba que el panel indica si el trabajador está disponible, con licencia médica o con jornada reducida. La información es solo operativa: fechas, tipo de reposo y estado de tramitación, sin antecedentes clínicos.

**Why this priority**: US7 estaba diferida y hoy no hay forma de saber por qué un trabajador falta ni cómo afecta eso a la operación; integrarla de forma visible evita asignar o preseleccionar a alguien que está con licencia.

**Independent Test**: Registrar una licencia médica autorizada de reposo total vigente, revisar Personal, Asignaciones y el panel, y verificar que los tres muestran el mismo estado de no disponibilidad sin borrar el historial ni los datos clínicos.

**Responsable:** Consuelo Estefania Hidalgo Salgado.

**Acceptance Scenarios**:

1. **Given** un trabajador ficticio en Personal, **When** se registra una licencia médica con fecha de inicio, fecha de término, tipo de reposo total o parcial y estado pendiente, autorizada, rechazada o finalizada, **Then** el registro queda asociado al trabajador y su estado se ve en Personal; el formulario no solicita diagnóstico, enfermedad, exámenes, tratamientos ni antecedentes clínicos (FR-011, FR-014, FR-016).
2. **Given** una licencia registrada, **When** se abre la gestión de Asignaciones, **Then** la asignación histórica del trabajador sigue existiendo y se muestra el mismo estado de licencia y disponibilidad que en Personal, con una explicación de que la licencia no elimina la asignación (FR-012, FR-013).
3. **Given** una licencia autorizada de reposo total vigente en la fecha actual, **When** se consulta el panel y se cambia al rol Barista/Trabajador, **Then** el trabajador aparece como "No disponible — Licencia médica", queda excluido de la preselección automática y sus indicadores históricos siguen consultables sin ponerse en cero (FR-013, FR-015).
4. **Given** una licencia autorizada de reposo parcial vigente, **When** se consulta Personal, Asignaciones y el panel, **Then** los tres muestran "Jornada reducida — Licencia médica" y el trabajador puede seguir siendo preseleccionado como disponible con esa advertencia (FR-013, FR-015).
5. **Given** licencias pendientes, rechazadas o finalizadas, **When** se consulta la disponibilidad, **Then** sus fechas y estados son visibles pero no cambian el estado de disponibilidad del trabajador (FR-013).
6. **Given** el rol Barista/Trabajador, Jefe de Turno o Cliente activo, **When** se intenta registrar, editar o cambiar el estado de una licencia, **Then** la acción se bloquea con un mensaje claro; solo el rol Administrador/Gerente puede gestionarla (FR-014, FR-020).
7. **Given** un trabajador con registros anteriores a esta historia, **When** se consulta su ficha, **Then** sus datos, asignaciones y mediciones siguen siendo válidos y no se le exige una licencia para permanecer disponible (FR-019, FR-022).
8. **Given** el formulario de licencia, **When** se intenta guardar un texto con información clínica, **Then** el registro se rechaza y se explica que solo se registran ausencias laborales ficcionales (FR-014, FR-016).

---

### User Story 4 - Encabezado compacto con ayuda del rol activo (Priority: P2)

La barra superior muestra el rol activo y una descripción de ayuda breve correspondiente solo a ese rol. Al cambiar de rol, el texto cambia de inmediato sin mostrar las descripciones de los demás roles ni comprimir los controles de la barra.

**Why this priority**: Mostrar todas las ayudas a la vez aprieta la barra superior y distrae; una ayuda única y dinámica mantiene la interfaz legible y coherente con el rol seleccionado.

**Independent Test**: Recorrer los cuatro roles y comprobar que en cada paso aparece una sola descripción, que pertenece al rol activo y que los controles de la barra conservan su tamaño y legibilidad.

**Responsable:** Daphnne Hidalgo.

**Acceptance Scenarios**:

1. **Given** cualquier rol activo, **When** se mira la barra de rol, **Then** se ve el nombre del rol y exactamente una descripción de ayuda breve correspondiente a ese rol; no aparecen descripciones de los otros roles (FR-017).
2. **Given** un cambio de rol, **When** la selección se aplica, **Then** la descripción de ayuda se actualiza de inmediato a la del nuevo rol sin alterar datos de negocio (FR-002, FR-017).
3. **Given** los cuatro nombres de rol, incluidos los más largos, **When** se muestra la barra en un ancho de pantalla habitual, **Then** el texto es legible, no se recorta ni se superpone con otros controles, y la barra no se aprieta ni reduce el tamaño de sus controles (FR-018, FR-021).

---

### User Story 5 - Continuidad sin romper lo existente (Priority: P2)

La persona que ya usaba la cafetería conserva sus flujos de Administrador y Jefe de Turno, su terminología y sus datos. Los cambios nuevos son aditivos: no crean credenciales, no reemplazan datos existentes y mantienen las reglas ya documentadas.

**Why this priority**: Las historias anteriores definen la base operativa; una incorporación de roles o licencias que la altere generaría regresiones difíciles de detectar.

**Independent Test**: Recorrer los flujos ya documentados para Administrador y Jefe de Turno, cambiar de rol varias veces y volver a abrir la aplicación, comprobando que trabajadores, asignaciones, mediciones y metas permanecen iguales.

**Responsable:** Emilio Vejar.

**Acceptance Scenarios**:

1. **Given** los flujos vigentes de Administrador/Gerente y Jefe de Turno, **When** se ejecutan después de incorporar el rol Cliente y las licencias, **Then** conservan su comportamiento previo salvo los cambios explícitamente descritos en esta especificación (FR-019).
2. **Given** datos de trabajadores, asignaciones, mediciones o metas creados antes de esta historia, **When** se precargan los datos simulados de atención o se registran licencias, **Then** esos datos se conservan íntegramente y no se duplican (FR-022).
3. **Given** solo un cambio de rol, **When** se completa, **Then** no se modifica ningún trabajador, asignación, medición, meta ni licencia (FR-002, FR-019).
4. **Given** un valor de rol guardado que ya no corresponde a una opción válida, **When** se abre la aplicación, **Then** se ajusta a una opción válida, se muestra el estado resultante y no aparece una pantalla confusa (FR-001, FR-021).
5. **Given** una vista vacía, parcial o no autorizada, **When** se abre, **Then** explica qué ocurre y cuál es el siguiente paso permitido, usando español legible y sin caracteres dañados (FR-020, FR-021).

---

### Edge Cases

- No hay trabajadores activos: el rol Barista/Trabajador muestra una explicación y no preselecciona a un trabajador inactivo ni inventa indicadores en cero.
- Todos los trabajadores activos están con licencia médica autorizada de reposo total: no hay preselección y el panel indica la razón; el trabajador con reposo parcial, si existe, se considera disponible con advertencia.
- El trabajador preseleccionado deja de estar disponible mientras el rol Barista/Trabajador sigue activo: se muestra su estado y se ofrece el siguiente trabajador disponible sin borrar su historial.
- La licencia vence, se rechaza o cambia a finalizada: la disponibilidad se recalcula de inmediato en Personal, Asignaciones y panel.
- Una licencia empieza en el futuro: se muestra como programada y no afecta la disponibilidad actual.
- Existen dos licencias para el mismo trabajador y fechas coincidentes: se muestra una advertencia clara y no seeda una doble contabilidad de ausencia.
- El rol Cliente se activa mientras hay una licencia registrada: no se muestra ningún dato de licencias ni de trabajadores.
- El evaluador Cliente envía dos evaluaciones para el mismo departamento y fecha: se conservan como opiniones distintas y se muestra la confirmación para cada una, sin eliminar la anterior de forma implícita.
- Se intenta guardar una licencia con fecha de término anterior al inicio o estado desconocido: se rechaza con un mensaje específico antes de guardar.
- Se intenta usar un acceso administrativo oculto mediante un enlace directo o una acción rápida anterior ya guardada: se bloquea y no se produce cambio parcial.
- El nombre del rol activo es de los más largos y el ancho disponible es reducido: la ayuda se mantiene legible sin comprimir los controles ni recortar información esencial.
- Se recarga la demostración mientras existen evaluaciones Cliente o licencias registradas por la persona: se respeta la advertencia de reemplazo ya existente y no se sobrescribe nada sin confirmación explícita.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El selector de rol DEBE ofrecer exactamente cuatro opciones: "Administrador / Gerente de Cafetería", "Jefe de Turno / Supervisor", "Barista / Trabajador (Solo lectura)" y "Cliente / Evaluación de atención"; DEBE conservar Administrador/Gerente como predeterminado, mostrar el rol activo de forma visible y aclarar que es un control demostrativo, no autenticación ni verificación de identidad.
- **FR-002**: Al cambiar el rol activo, el sistema DEBE actualizar de inmediato vistas, botones, ayudas y datos visibles, sin modificar trabajadores, asignaciones, mediciones, metas ni licencias como consecuencia del cambio.
- **FR-003**: Al entrar al rol Barista/Trabajador, el sistema DEBE preseleccionar automáticamente el primer trabajador disponible en el orden existente de Personal y DEBE mostrar de inmediato los indicadores reales de ese trabajador en lugar de un panel en cero.
- **FR-004**: La elección manual de trabajador en el rol Barista/Trabajador DEBE conservarse mientras sea válida y disponible; la preselección automática solo DEBE aplicarse al entrar al rol o cuando la elección actual deje de ser válida o disponible.
- **FR-005**: Con el rol Barista/Trabajador activo, el menú lateral y "Acciones rápidas" DEBEN ocultar "Nuevo personal", "Áreas de trabajo", "Asignaciones"/"Asignaciones de área" y "Cargar datos"/"Cargar datos de demostración", manteniendo solo los accesos permitidos para el rol.
- **FR-006**: Si no hay trabajadores disponibles o el trabajador seleccionado no tiene mediciones, el panel del rol Barista/Trabajador DEBE mostrar un estado vacío explicativo y NO DEBE presentar indicadores ficticios en cero.
- **FR-007**: Con el rol Cliente activo, el sistema DEBE habilitar únicamente la vista de atención al cliente; el resto de vistas, datos de personal, mediciones, licencias y acciones de gestión DEBEN estar ocultas o bloqueadas.
- **FR-008**: La vista del Cliente DEBE contener datos simulados precargados de atención para Barra, Cocina y Salón, y DEBE conservarlos sin duplicarlos ni sobrescribir evaluaciones previas en aperturas sucesivas.
- **FR-009**: El rol Cliente DEBE poder consultar la atención por departamento y registrar una evaluación con departamento, puntuación de 1 a 5, comentario opcional y fecha, mostrando una confirmación comprensible; NO DEBE permitir evaluar ni identificar trabajadores individuales.
- **FR-010**: Los textos de la vista del Cliente DEBEN explicar el propósito de la consulta, el significado de Barra, Cocina y Salón, la escala de 1 a 5, el carácter ficticio de los datos y la anonimidad de la evaluación, usando la misma terminología que el resto del producto.
- **FR-011**: La gestión de Personal DEBE incluir el registro y el estado de Licencias Médicas con trabajador, fecha de inicio, fecha de término, tipo de reposo (total o parcial) y estado (pendiente, autorizada, rechazada o finalizada), sin campos de diagnóstico, enfermedad, exámenes, tratamientos ni antecedentes clínicos.
- **FR-012**: La gestión de Asignaciones DEBE mostrar el estado de licencia y disponibilidad del trabajador junto a su asignación histórica y DEBE explicar que una licencia autorizada no elimina ni reemplaza esa asignación.
- **FR-013**: El sistema DEBE mostrar de forma coherente en Personal, Asignaciones y panel los estados "Disponible", "No disponible — Licencia médica", "Jornada reducida — Licencia médica" e "Inactivo"; el estado de licencia DEBE derivarse de una licencia autorizada cuyo periodo incluya la fecha actual, con reposo total para no disponibilidad y reposo parcial para jornada reducida, sin que las licencias pendientes, rechazadas o finalizadas cambien la disponibilidad.
- **FR-014**: Solo el rol Administrador/Gerente DEBE poder crear, editar, cerrar y cambiar el estado de las licencias médicas; los demás roles DEBEN tener estas acciones bloqueadas y el sistema DEBE rechazar cualquier contenido clínico antes de guardar.
- **FR-015**: El panel DEBE mostrar el estado de disponibilidad del trabajador seleccionado, DEBE excluir de la preselección automática a los trabajadores con licencia autorizada de reposo total vigente, DEBE conservar consultables sus indicadores históricos sin ponerlos en cero y NO DEBE generar nuevas mediciones para el periodo de reposo total autorizado.
- **FR-016**: La ayuda de Licencias Médicas DEBE explicar su finalidad operativa, los cuatro estados de tramitación, la diferencia entre reposo total y parcial, el efecto en la disponibilidad, el uso exclusivo de datos ficticios y la ausencia de información clínica.
- **FR-017**: La barra de rol activo DEBE mostrar el nombre del rol y una única descripción de ayuda breve correspondiente al rol seleccionado, sin mostrar simultáneamente las descripciones de los otros roles.
- **FR-018**: La barra de rol activo DEBE permanecer compacta al mostrar la ayuda: los controles conservan su tamaño y legibilidad, el texto no se recorta ni se superpone y no se aprieta la barra superior.
- **FR-019**: El sistema DEBE conservar el comportamiento previamente documentado para los roles Administrador/Gerente y Jefe de Turno, la terminología oficial de departamentos Barra, Cocina y Salón y cargos Barista, Cajero, Mesero, Cocinero y Encargado, y las reglas de validación existentes, salvo los cambios explícitos de esta especificación.
- **FR-020**: Cualquier acción no permitida para el rol activo, incluidos accesos ocultos invocados por otro medio, DEBE bloquearse con un mensaje claro que explique el motivo y NO DEBE guardar cambios parciales.
- **FR-021**: Los estados vacíos, parciales y no autorizados DEBEN explicar qué ocurre y cuál es el siguiente paso permitido; todos los textos DEBEN estar en español legible, completos y sin caracteres dañados.
- **FR-022**: La precarga existente DEBE conservar cualquier dato previo sin duplicarlo ni sobrescribirlo en aperturas sucesivas; los datos simulados de atención y las licencias de demostración solo DEBEN incorporarse cuando no existan registros equivalentes del mismo tipo y la recarga manual de demostración DEBE mantener la advertencia y confirmación de reemplazo ya vigente.

### Key Entities *(include if feature involves data)*

- **Rol activo**: Selección demostrativa entre Administrador/Gerente, Jefe de Turno, Barista/Trabajador y Cliente; determina vistas, acciones, ayuda y alcance de datos sin verificar identidad.
- **Trabajador**: Persona ficticia de la cafetería con estado laboral, cargo y asignación histórica; su disponibilidad puede verse afectada por una licencia médica autorizada vigente.
- **Disponibilidad**: Estado operativo derivado para un trabajador en una fecha: Disponible, No disponible — Licencia médica, Jornada reducida — Licencia médica o Inactivo.
- **Licencia médica (US7)**: Registro ficticio y confidencial de ausencia laboral con trabajador, fechas, tipo de reposo total o parcial y estado pendiente, autorizada, rechazada o finalizada; excluye información clínica.
- **Atención por departamento**: Consulta de los servicios de Barra, Cocina y Salón con datos simulados de evaluación, sin identificar trabajadores.
- **Evaluación del Cliente**: Opinión anónima de demostración sobre un departamento, con puntuación de 1 a 5, comentario opcional y fecha; no es una medición de productividad.
- **Ayuda contextual del rol**: Descripción breve y única asociada al rol activo, mostrada en la barra superior y complementada por ayudas específicas en cada vista.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de los cambios al rol Barista/Trabajador con al menos un trabajador disponible que tenga indicadores registrados muestra un trabajador preseleccionado y sus indicadores reales en menos de 1 segundo, sin paneles en cero.
- **SC-002**: El 100% de los accesos "Nuevo personal", "Áreas de trabajo", "Asignaciones" y "Cargar datos" permanece oculto en menú lateral y "Acciones rápidas" durante el rol Barista/Trabajador; el 100% de los intentos directos se bloquea sin cambios parciales.
- **SC-003**: Una persona con el rol Cliente puede consultar los tres departamentos y registrar una evaluación en menos de 2 minutos, con 0 accesos a datos de personal, productividad o licencias.
- **SC-004**: Al abrir la aplicación 10 veces seguidas, el número de evaluaciones Cliente y registros de licencia simulados se mantiene exactamente igual y los datos previos no se sobrescriben.
- **SC-005**: El 100% de los trabajadores con licencia médica autorizada vigente muestra el mismo estado de disponibilidad en Personal, Asignaciones y panel; 0 trabajadores con reposo total vigente son preseleccionados automáticamente.
- **SC-006**: El 100% de los registros de licencia contiene solo datos operativos y 0 campos clínicos; al menos el 90% de personas nuevas entiende el propósito y los estados después de leer la ayuda, sin asistencia externa.
- **SC-007**: La barra de rol activo muestra exactamente una descripción por rol, se actualiza en menos de 1 segundo al cambiar de rol y no presenta recortes, superposiciones ni controles comprimidos en los cuatro roles.
- **SC-008**: El 100% de las ayudas, etiquetas y estados vacíos o no autorizados es legible, está en español y no contiene caracteres dañados ni textos incompletos.
- **SC-009**: El 100% de los flujos ya documentados para Administrador/Gerente y Jefe de Turno conserva su comportamiento previo, con 0 cambios en trabajadores, asignaciones, mediciones o metas cuando solo se cambia de rol o se agregan datos simulados de demostración.

## Assumptions

- La aplicación continúa siendo una herramienta académica en español, con datos ficticios y selector de rol demostrativo; no se incorporan credenciales, autenticación real ni tramitación médica real.
- Se mantiene la terminología oficial de los departamentos Barra, Cocina y Salón presentados como «Área de trabajo», y de los cargos Barista, Cajero, Mesero, Cocinero y Encargado.
- "Primer trabajador disponible" significa el primero en el orden ya existente de Personal que esté activo y no tenga una licencia médica autorizada de reposo total vigente en la fecha actual; el reposo parcial se considera disponible con jornada reducida.
- La preselección ocurre al entrar al rol Barista/Trabajador o cuando la selección anterior deja de ser válida; una elección manual válida tiene prioridad hasta que se cambie de rol o deje de estar disponible.
- Las evaluaciones del Cliente son de departamento, anónimas y de demostración; usan la escala de 1 a 5 ya empleada para evaluaciones cualitativas y no se asocian a trabajadores ni a mediciones de productividad.
- Los datos simulados de atención se precargan solo cuando no existen evaluaciones Cliente previas, de forma independiente de los datos de personal ya presentes, para no dejar la nueva vista vacía en instalaciones existentes.
- US7 se integra solo en su dimensión operativa y confidencial: se registran ausencias, fechas, tipo de reposo y estado de tramitación, sin diagnósticos, exámenes, tratamientos ni antecedentes clínicos; las licencias pendientes o rechazadas no restringen la disponibilidad.
- Una licencia autorizada de reposo total impide generar nuevas mediciones durante su periodo, pero conserva íntegramente el historial y las asignaciones; una licencia parcial solo reduce la jornada informada.
- "Compactar" la barra superior significa mostrar una sola ayuda breve del rol activo en lugar de todas, sin reducir tamaño de controles ni recortar información esencial; no implica cambiar la estructura general de la interfaz.
- Las reglas de validación de periodos, indicadores, resultados, asignaciones y duplicados, así como la advertencia de uso académico y datos ficticios, continúan aplicándose a los registros nuevos.
- Dependencia: esta historia se apoya en los datos, el catálogo de ocupaciones y las reglas de validación ya definidos para la cafetería; no crea una nueva fuente de datos de personal ni cambia las reglas de asignación histórica.
- La verificación de esta historia combina recorridos por los cuatro roles, comprobación de estados de licencia y disponibilidad, repetición de aperturas para detectar duplicados y revisión visual de los textos y del encabezado.
