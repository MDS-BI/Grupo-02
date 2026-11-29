---
description: "Task list for feature implementation"
---

# Tasks: Roles completos, licencias médicas e interfaz compacta de cafetería

**Input**: Design documents from `/specs/004-roles-cliente-licencias-ui/`

**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `.specify/memory/constitution.md`

**Tests**: Incluidas porque el usuario pidió explícitamente implementar **y probar** la funcionalidad.

**Organization**: Tareas agrupadas por user story para permitir implementación y verificación independientes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Se puede ejecutar en paralelo (archivos distintos, sin dependencias incompletas).
- **[Story]**: Etiqueta US1-US5 solo en fases de user story; ausente en Setup, Foundational y Polish.
- Todas las tareas incluyen rutas exactas de archivo.

## Path Conventions

- Proyecto único de frontend: `src/`, `tests/` y `index.html` en la raíz del repositorio.
- Sin backend, sin nuevo paquete, sin dependencias nuevas en `package.json`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirmar la línea base y crear los módulos nuevos con superficies de export claras.

- [X] T001 Confirmar línea base en `package.json` y `README.md`: sin dependencias nuevas, `npm test -- --run` con 21 archivos/218 pruebas en verde y `npm run build` correcto.
- [X] T002 [P] Crear `src/availability.js` con exports iniciales de `activeAuthorizedLeave`, `availabilityFor`, `firstAvailableWorker`, `isWorkerMeasurable` y `leaveOverlapsPeriod` según `contracts/availability-contract.md`.
- [X] T003 [P] Crear `src/license-storage.js` con exports iniciales de `loadLicenses`, `saveLicenses`, `validateLicense`, `addLicense`, `updateLicense`, `changeLicenseStatus` y `seedFeatureLicensesIfEmpty` según `contracts/storage-contracts.md`.
- [X] T004 [P] Crear `src/client-ratings.js` con exports iniciales de `loadClientRatings`, `saveClientRatings`, `validateClientRating`, `addClientRating`, `seedClientRatingsIfEmpty` y `summarizeClientRatings` según `contracts/storage-contracts.md`.

**Checkpoint**: Módulos nuevos listos para recibir implementación; línea base preservada.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Lógica compartida y matriz de roles que bloquea todas las user stories.

**⚠️ CRITICAL**: Ninguna user story puede comenzar hasta completar esta fase. Las pruebas de lógica se escriben primero y deben fallar antes de la implementación.

- [X] T005 [P] Crear `tests/unit/availability.test.js` con casos de precedencia Inactivo > reposo total > reposo parcial > Disponible, `fechaFin === null`, solapamientos, `firstAvailableWorker()` y `leaveOverlapsPeriod()`.
- [X] T006 [P] Crear `tests/unit/license-storage.test.js` con casos de enums, fechas inválidas, términos clínicos, estado `finalizada`, permiso `license:write` y semilla de 2 licencias.
- [X] T007 [P] Crear `tests/unit/client-ratings.test.js` con casos de departamento, puntuación entera 1-5, fecha futura, comentario de 240 caracteres, ausencia de `entity_id`, `origen` y semilla de 6 evaluaciones.
- [X] T008 Implementar las funciones puras de `src/availability.js` según `contracts/availability-contract.md` y `data-model.md` §5, sin persistir estado calculado.
- [X] T009 Implementar CRUD, validación, guardián de permiso, generación de `id`, marcas de auditoría y semilla en `src/license-storage.js` según `contracts/storage-contracts.md` §2.1, §3 y §5.1.
- [X] T010 Implementar CRUD, validación, resumen agregado, generación de `id` y semilla en `src/client-ratings.js` según `contracts/storage-contracts.md` §2.2, §3 y §5.2.
- [X] T011 Actualizar `clearAll()` y `loadDemoData({ force: true })` en `src/storage.js` para incluir `erp_base_module:licencias_medicas` y `erp_base_module:evaluaciones_cliente`, conservando `needsCoreDemoSeed()` sin cambios.
- [X] T012 [P] Actualizar `tests/unit/roles.test.js` para esperar cuatro roles, `client` en `allowedModules()`, `client:rate` solo para Cliente y `license:write` solo para Administrador.
- [X] T013 Actualizar `ROLES`, `ROLE_OPTIONS`, `allowedModules()`, `canPerform()` y `scopeDescription()` en `src/roles.js` según `contracts/role-permissions.md` §1 y §2.
- [X] T014 Integrar la orquestación `seedFeatureDemoDataIfEmpty()` en el arranque y la recarga forzada de `src/app.js`, llamando a las semillas de `src/license-storage.js` y `src/client-ratings.js` después de la semilla base.
- [X] T015 Crear `tests/unit/storage-seed.test.js` para verificar 10 aperturas sin duplicados, preservación de evaluaciones `origen: 'cliente'` y limpieza de las dos claves nuevas en recarga forzada.

**Checkpoint**: Fundamento listo; las user stories pueden comenzar. US1, US2, US3 y US4 comparten `src/app.js`, por lo que sus tareas de integración deben secuenciarse si hay un solo desarrollador.

---

## Phase 3: User Story 1 - Barista ve su desempeño desde el primer cambio de rol (Priority: P1) 🎯 MVP

**Goal**: Preseleccionar al primer trabajador disponible y ocultar/bloquear accesos administrativos para Barista/Trabajador sin modificar datos de negocio.

**Independent Test**: Cambiar de Administrador a Barista desde el estado inicial; verificar trabajador preseleccionado con indicadores reales, menú con solo cuatro entradas y actions rápidas administrativas ocultas y bloqueadas.

### Tests for User Story 1 (escribir primero; deben fallar antes de la implementación) ⚠️

- [X] T016 [P] [US1] Crear `tests/integration/barista-preselection.test.js` con escenarios de primer disponible, conservación de elección manual, exclusión de reposo total, reposo parcial con advertencia y estado vacío sin mediciones.
- [X] T017 [P] [US1] Actualizar `tests/integration/role-access.test.js` para esperar cuatro roles y verificar que `nav-entities`, `nav-departments`, `nav-assignments`, `nav-search`, `action-new-entity`, `action-open-entities` y `action-load-demo` quedan ocultos para Barista.

### Implementation for User Story 1

- [X] T018 [US1] Implementar `ensureBaristaWorkerSelection()` en `src/app.js`, invocándolo en arranque con rol guardado, `handleRoleChange()` y cambios de licencia, usando `firstAvailableWorker()` de `src/availability.js`.
- [X] T019 [US1] Ajustar el filtrado de `visibleEntities()`/`visibleDocuments()` y el estado vacío en `src/app.js` y `src/components/dashboard.js` para mostrar los indicadores del trabajador preseleccionado, nunca un cero ficticio.
- [X] T020 [US1] Ocultar la navegación administrativa y las acciones rápidas de Barista en `src/components/shell.js` y `src/app.js`, conservando Panel, Mi desempeño, Mi evolución y `action-open-history`.
- [X] T021 [US1] Bloquear invocaciones directas de acciones administrativas con `canPerform()` en `src/app.js` y mostrar el mensaje «Tu rol no permite esta acción. Cambia a un rol con permisos o consulta tu desempeño.»

**Checkpoint**: US1 es funcional y verificable de forma independiente; MVP disponible.

---

## Phase 4: User Story 2 - Cliente consulta y evalúa la atención por departamento (Priority: P1)

**Goal**: Añadir el rol Cliente con una única vista auto-explicativa, datos simulados por Barra/Cocina/Salón y evaluaciones anónimas de 1 a 5.

**Independent Test**: Seleccionar Cliente, ver los tres departamentos con datos precargados, registrar una evaluación y comprobar que no existe acceso a personal, productividad, licencias ni metas.

### Tests for User Story 2 (escribir primero; deben fallar antes de la implementación) ⚠️

- [X] T022 [P] [US2] Crear `tests/integration/client-role.test.js` con escenarios de selector de cuatro opciones, fuerza de `view-client`, precarga de Barra/Cocina/Salón, envío anónimo, mensaje de confirmación y bloqueo de otras vistas.
- [X] T023 [P] [US2] Ampliar `tests/unit/client-ratings.test.js` con puntuaciones `0`, `6`, decimales, fecha futura, comentarios con `EMP-` o términos clínicos y dos evaluaciones válidas para el mismo departamento/fecha.

### Implementation for User Story 2

- [X] T024 [US2] Añadir en `index.html` el botón `#nav-client`, la sección `#view-client`, `#client-form`, `#client-department`, `#client-score`, `#client-comment`, `#client-date`, `#client-error`, `#client-submit`, `#client-summary`, `#client-list` y `#client-empty` según `contracts/ui-contracts.md` §1 y §5.
- [X] T025 [US2] Registrar `client` en `MODULES` y `VIEWS.client = '#view-client'` en `src/app.js`, forzando esa vista cuando `rolActivo === 'cliente'` aunque se solicite otra.
- [X] T026 [US2] Implementar `populateClientDepartments()`, `renderClientSummary()` y `handleClientRatingSubmit()` en `src/app.js` usando `src/client-ratings.js` y el guardián `client:rate`.
- [X] T027 [US2] Añadir en `src/components/help-text.js` los textos de `view-client` que explican Barra, Cocina, Salón, escala 1-5, datos ficticios y anonimidad de la evaluación.
- [X] T028 [US2] Añadir estilos compactos para `#view-client`, `#client-form`, `#client-summary` y `#client-list` en `src/styles.css` sin modificar el layout de los módulos existentes.

**Checkpoint**: US2 es funcional y verificable de forma independiente, sin exposición de datos operativos.

---

## Phase 5: User Story 3 - Licencias médicas visibles y su efecto en la disponibilidad (Priority: P1)

**Goal**: Registrar licencias operativas desde Personal, reflejar el mismo estado en Asignaciones y panel, y evitar nuevas mediciones durante reposo total autorizado vigente.

**Independent Test**: Registrar una licencia autorizada de reposo total vigente; verificar el mismo badge en Personal, Asignaciones y panel, exclusión de preselección y conservación del historial; repetir con reposo parcial.

### Tests for User Story 3 (escribir primero; deben fallar antes de la implementación) ⚠️

- [X] T029 [P] [US3] Crear `tests/integration/license-visibility.test.js` con escenarios de formulario sin campos clínicos, validación de fechas/enums, listado, badges en Personal y Asignaciones, resumen del panel y denegación para Barista/Supervisor/Cliente.
- [X] T030 [P] [US3] Crear `tests/integration/document-license.test.js` con escenarios de bloqueo por reposo total vigente, permanencia con reposo parcial, licencia futura/pendiente/rechazada/finalizada y corrección que mueve el periodo a una licencia total.
- [X] T031 [P] [US3] Actualizar `tests/integration/evolution.test.js` para verificar que las mediciones históricas de un trabajador con licencia no se ponen en cero ni desaparecen.

### Implementation for User Story 3

- [X] T032 [US3] Añadir en `index.html` la tarjeta «Licencias médicas (US7)» dentro de `#view-entities` con `#license-form`, `#license-entity`, `#license-start`, `#license-end`, `#license-type`, `#license-status`, `#license-error`, `#license-submit`, `#license-list` y `#license-empty`.
- [X] T033 [US3] Implementar `clearLicenseForm()`, `startLicenseEdit()`, `handleLicenseSubmit()`, `renderLicenseList()` y el cambio de estado en `src/app.js` usando `src/license-storage.js`, con bloqueo de edición para licencias `finalizada`.
- [X] T034 [US3] Renderizar badges de disponibilidad y títulos explicativos en el listado de Personal y en `#edit-entity` mediante `src/components/entity-list.js` y `src/app.js`.
- [X] T035 [US3] Renderizar el mismo badge y la explicación «la licencia no elimina la asignación» en `#assignment-list` y `#assignment-entity-filter` mediante `src/components/assignment-list.js` y `src/app.js`.
- [X] T036 [US3] Renderizar `#dashboard-availability` en `src/components/dashboard.js`: estado individual para Barista y resumen «Disponibles: X · Con licencia médica: Y» para Administrador/Supervisor.
- [X] T037 [US3] Añadir etiquetas de no medibilidad en `#document-entity`/`#edit-document` y el guardián persistente de reposo total en `src/components/document-form.js` y `src/storage.js`, usando `isWorkerMeasurable()` y `leaveOverlapsPeriod()`.
- [X] T038 [US3] Añadir en `src/components/help-text.js` la ayuda de licencias con finalidad operativa, cuatro estados, diferencia total/parcial, efecto en disponibilidad, datos ficticios y ausencia de información clínica.

**Checkpoint**: US3 es funcional y verificable de forma independiente; las tres vistas comparten el mismo estado derivado.

---

## Phase 6: User Story 4 - Encabezado compacto con ayuda del rol activo (Priority: P2)

**Goal**: Mostrar una sola descripción breve por rol en la barra superior, actualizada al instante y sin comprimir controles.

**Independent Test**: Recorrer los cuatro roles; comprobar que `#role-help` contiene solo la ayuda del rol activo, que cambia inmediatamente y que las ayudas de otros roles no aparecen en la barra.

### Tests for User Story 4 (escribir primero; deben fallar antes de la implementación) ⚠️

- [X] T039 [P] [US4] Crear `tests/integration/role-header.test.js` con escenarios de una sola ayuda activa por rol, actualización inmediata, ausencia de descripciones de otros roles y ayuda neutra de `role-select` sin enumeración de roles.
- [X] T040 [P] [US4] Ampliar `tests/unit/roles.test.js` con aserciones del mapa `ROLE_HELP`, incluidos los cuatro textos exactos de `contracts/role-permissions.md` §5.

### Implementation for User Story 4

- [X] T041 [US4] Añadir `#role-help` dentro de `#role-controls` en `index.html` y estilos de salto controlado en `src/styles.css` para evitar recortes y superposiciones.
- [X] T042 [US4] Definir `ROLE_HELP` y renderizar `#role-help` en `src/components/help-text.js`, asegurando que `applyHelpText(document)` no inyecte textos de roles en `[data-help="role-select"]`.
- [X] T043 [US4] Actualizar `applyRoleControls()` y `handleRoleChange()` en `src/app.js` para refrescar `#role-help` y `#role-scope` en el mismo evento, con alcance «Solo atención al cliente» para Cliente.

**Checkpoint**: US4 es funcional y verificable de forma independiente; la barra permanece compacta en los cuatro roles.

---

## Phase 7: User Story 5 - Continuidad sin romper lo existente (Priority: P2)

**Goal**: Conservar flujos de Administrador y Jefe de Turno, terminología oficial y datos previos tras incorporar Cliente, licencias y encabezado compacto.

**Independent Test**: Recorrer flujos vigentes de Administrador/Supervisor, cambiar de rol varias veces y volver a abrir la aplicación; verificar que trabajadores, asignaciones, mediciones y metas permanecen iguales.

### Tests for User Story 5 (escribir primero; deben fallar antes de la implementación) ⚠️

- [X] T044 [P] [US5] Actualizar `tests/integration/cafe-role-ui.test.js` y `tests/integration/relabeling.test.js` para mantener la terminología de Barra/Cocina/Salón y los cinco cargos, añadiendo la cuarta opción de rol y la ayuda compacta.
- [X] T045 [P] [US5] Crear `tests/integration/continuity.test.js` para demostrar que cambios de rol, precarga de Cliente y registro de licencias no mutan `erp_base_module:entities`, `erp_base_module:historial_departamentos`, `erp_base_module:documents` ni metas.

### Implementation for User Story 5

- [X] T046 [US5] Ajustar el orden de `applyLabels()` y la pasada final de `applyRolePermissions()` en `src/app.js` para que el bucle genérico de `.rrhh-nav` no vuelva a mostrar módulos no permitidos.
- [X] T047 [US5] Revisar las validaciones de `src/storage.js` para conservar reglas de periodos, indicadores, duplicados y asignaciones históricas, añadiendo solo el guardián de licencia total ya planificado.
- [X] T048 [US5] Actualizar `README.md` y `specs/004-roles-cliente-licencias-ui/quickstart.md` para documentar cuatro roles, dos claves nuevas, badges de disponibilidad y mensajes de estados vacíos/no autorizados.

**Checkpoint**: Todas las user stories funcionan sin regresiones documentadas.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Accesibilidad, textos, verificación completa y cierre de documentación.

- [X] T049 [P] Auditar textos en español en `src/components/help-text.js`, eliminando caracteres dañados, textos incompletos y referencias a roles no activos.
- [X] T050 [P] Añadir estilos `:focus-visible` y compactos para `#role-help`, `#dashboard-availability` y los formularios nuevos en `src/styles.css`.
- [X] T051 Añadir `aria-describedby`, `aria-live` y manejo de foco para `#license-error`, `#client-error` y `#role-help` en `index.html` y `src/app.js`.
- [X] T052 Ejecutar los scripts definidos en `package.json` (`npm test -- --run` y `npm run build`) y corregir fallos en `tests/unit/`, `tests/integration/` y `src/`.
- [X] T053 Ejecutar los siete flujos de `specs/004-roles-cliente-licencias-ui/quickstart.md` y corregir incidencias visuales o funcionales en `index.html`, `src/app.js` y `src/styles.css`.

**Checkpoint**: Feature lista para revisión; sin lint/typecheck configurado en `package.json`.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sin dependencias; puede iniciar de inmediato.
- **Foundational (Phase 2)**: Depende de Setup; BLOCKS US1-US5.
- **User Stories (Phase 3-7)**: Dependen de Foundational.
  - US1, US2, US3 y US4 son independientes entre sí desde el punto de vista funcional.
  - US5 depende de que US1-US4 estén completas para verificar continuidad.
  - `src/app.js` e `index.html` son archivos compartidos: si hay un solo desarrollador, secuenciar las tareas de integración en orden US1 → US2 → US3 → US4 → US5.
- **Polish (Phase 8)**: Depende de todas las user stories deseadas.

### User Story Dependencies

```text
Setup (T001-T004)
  └─ Foundational (T005-T015)
       ├─ US1 Barista (T016-T021)  ─ MVP
       ├─ US2 Cliente (T022-T028)
       ├─ US3 Licencias (T029-T038)
       ├─ US4 Encabezado (T039-T043)
       └─ US5 Continuidad (T044-T048) ─ depende de US1-US4
            └─ Polish (T049-T053)
```

### Within Each User Story

1. Escribir las pruebas marcadas como "write first" y confirmar que fallan.
2. Añadir markup/estilos específicos de la historia.
3. Implementar lógica en módulos pequeños antes de cablear en `src/app.js`.
4. Integrar con roles/permisos existentes.
5. Verificar el independent test antes de pasar a la siguiente historia.

### Parallel Opportunities

- Setup: T002, T003 y T004 crean archivos distintos.
- Foundational: T005, T006, T007, T012 y T015 son pruebas en archivos distintos; T008, T009 y T010 implementan módulos distintos.
- US1: T016 y T017 pueden ejecutarse juntas.
- US2: T022 y T023 pueden ejecutarse juntas.
- US3: T029, T030 y T031 pueden ejecutarse juntas.
- US4: T039 y T040 pueden ejecutarse juntas.
- US5: T044 y T045 pueden ejecutarse juntas.
- Polish: T049 y T050 tocan archivos distintos.

---

## Parallel Example: User Story 1

```text
Task: T016 - Crear tests/integration/barista-preselection.test.js
Task: T017 - Actualizar tests/integration/role-access.test.js
```

## Parallel Example: User Story 2

```text
Task: T022 - Crear tests/integration/client-role.test.js
Task: T023 - Ampliar tests/unit/client-ratings.test.js
```

## Parallel Example: User Story 3

```text
Task: T029 - Crear tests/integration/license-visibility.test.js
Task: T030 - Crear tests/integration/document-license.test.js
Task: T031 - Actualizar tests/integration/evolution.test.js
```

## Parallel Example: User Story 4

```text
Task: T039 - Crear tests/integration/role-header.test.js
Task: T040 - Ampliar tests/unit/roles.test.js
```

## Parallel Example: User Story 5

```text
Task: T044 - Actualizar tests/integration/cafe-role-ui.test.js y tests/integration/relabeling.test.js
Task: T045 - Crear tests/integration/continuity.test.js
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar Phase 1: Setup.
2. Completar Phase 2: Foundational (CRITICAL).
3. Completar Phase 3: US1 Barista.
4. **STOP and VALIDATE**: ejecutar el independent test de US1 y `npm test -- --run`.
5. Demostrar preselección y ocultación de accesos antes de continuar.

### Incremental Delivery

1. Setup + Foundational → base lista.
2. US1 → verificar MVP.
3. US2 → verificar rol Cliente sin exponer datos operativos.
4. US3 → verificar licencias y disponibilidad coherente.
5. US4 → verificar encabezado compacto.
6. US5 → verificar continuidad y regresiones.
7. Polish → verificación completa con `npm test -- --run` y `npm run build`.

### Parallel Team Strategy

Con varios desarrolladores, después de Foundational:

- Developer A: US1 Barista.
- Developer B: US2 Cliente.
- Developer C: US3 Licencias.
- Developer D: US4 Encabezado.
- Integrar `src/app.js` e `index.html` en una pasada secuencial antes de US5.

---

## Notes

- `[P]` = archivos distintos y sin dependencias incompletas.
- `[USn]` = trazabilidad con `spec.md` §User Scenarios.
- No hay endpoints HTTP; los "contratos" son de módulos, DOM y `localStorage`.
- No hay script de lint ni typecheck en `package.json`; la verificación es `npm test -- --run` y `npm run build`.
- Cada historia debe quedar en checkpoint funcional antes de continuar.
- Evitar tareas vagas, mezclar cambios no relacionados en el mismo archivo o introducir datos reales/clínicos.
