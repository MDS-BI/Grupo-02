# Implementation Plan: Roles completos, licencias médicas e interfaz compacta de cafetería

**Branch**: `006-roles-cliente-licencias-ui` | **Date**: 2026-11-29 | **Spec**: `specs/004-roles-cliente-licencias-ui/spec.md`

**Input**: Especificación `specs/004-roles-cliente-licencias-ui/spec.md`, arquitectura actual de `src/`, contratos de `specs/002-rrhh-productividad/` y `specs/003-cafe-shift-role-ui/`, y hallazgos de `research.md`.

**Note**: Plan generado por `/speckit.plan`. Las tareas de implementación se documentan en `tasks.md` solo a petición explícita.

## Summary

Completar la matriz de roles de la cafetería sin alterar los flujos ya vigentes de Administrador/Gerente y Jefe de Turno: preseleccionar al primer trabajador disponible al entrar como Barista/Trabajador, ocultar y bloquear accesos administrativos, añadir el rol Cliente con evaluación de atención por departamento, integrar Licencias Médicas (US7) como dato operativo visible en Personal y Asignaciones, y compactar la barra de rol para mostrar solo la ayuda del rol activo. La solución conserva Vite + JavaScript puro + `localStorage`, reutiliza `roles.js`, `storage.js`, `help-text.js` y los componentes de panel/navegación, y añade solo módulos pequeños para disponibilidad, licencias y evaluaciones del Cliente. Se mantienen los tres departamentos oficiales (Barra, Cocina, Salón), los cinco cargos (Barista, Cajero, Mesero, Cocinero, Encargado), los turnos Mañana/Tarde y el carácter demostrativo del selector de rol.

## Technical Context

**Language/Version**: JavaScript ES modules para navegadores modernos; Vite `^8.2.1` (`package.json:6-15`).

**Primary Dependencies**: Vite, Vitest `^4.1.10` y jsdom `^30.0.1`; sin framework de interfaz, backend ni dependencias nuevas.

**Storage**: `localStorage` del navegador. Se conservan las siete claves `erp_base_module:*` documentadas en `specs/002-rrhh-productividad/contracts/storage.md:5-13` y se añaden dos claves adicionales y aditivas: `erp_base_module:licencias_medicas` y `erp_base_module:evaluaciones_cliente`. La preferencia `erp_dashboard_department` no se modifica.

**Testing**: Vitest con JSDOM creado manualmente en pruebas de integración; comando `npm test -- --run` (`package.json:9`, `README.md:83-87`). Compilación con `npm run build` (`package.json:7`). No hay script de lint ni typecheck configurado. Línea base verificada: 21 archivos y 218 pruebas, todas en verde.

**Target Platform**: Aplicación web local de un solo usuario en navegador de escritorio; sin servidor, autenticación, sincronización ni llamadas de red.

**Project Type**: Aplicación web de una sola página (solo frontend).

**Performance Goals**: Preselección del Barista y actualización de la ayuda del rol en menos de 1 segundo (SC-001, SC-007); recorrido completo del Cliente en menos de 2 minutos (SC-003); sin solicitudes de red adicionales; 10 aperturas consecutivas sin duplicados (SC-004).

**Constraints**: Datos exclusivamente ficticios; selector de rol demostrativo, no autenticación; departamentos solo Barra, Cocina y Salón; cargos solo Barista, Cajero, Mesero, Cocinero y Encargado; turnos solo Mañana y Tarde; US7 se integra solo en su dimensión operativa, sin diagnósticos ni datos clínicos; se conservan folios, periodos, asignaciones históricas y validaciones vigentes de `001`/`002`/`003`; las dos claves nuevas son la única extensión de persistencia permitida por esta feature.

**Scale/Scope**: 6 trabajadores, 3 departamentos, 6 asignaciones históricas, 12 mediciones en 2 períodos, 5 cargos, 4 roles activos, 2 licencias de demostración, 6 evaluaciones Cliente de demostración y aproximadamente 12 vistas/formularios.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio (`.specify/memory/constitution.md`) | Evaluación | Evidencia en el diseño |
|---|---|---|
| I. Code Quality & Maintainability | PASS | Se reutilizan `roles.js`, `storage.js`, `app.js`, `help-text.js`, `shell.js` y `dashboard.js`. Solo se añaden tres módulos pequeños con responsabilidad única: disponibilidad, licencias y evaluaciones del Cliente. No cambia el framework ni la forma de configurar custom fields. |
| II. Test-First & Verification | PASS | Línea base de 218 pruebas en verde; cada historia incorpora pruebas unitarias de reglas y de integración de UI antes o junto con el cambio. Verificación obligatoria con `npm test -- --run` y `npm run build`. |
| III. User Experience Consistency | PASS | Una sola terminología para departamentos y cargos, estados vacíos/no autorizados/parciales explícitos, mismos badges de disponibilidad en Personal, Asignaciones y panel, ayuda dinámica por rol y bloqueos con mensaje claro. |
| IV. Performance & Reliability | PASS | La disponibilidad se deriva en memoria desde arreglos pequeños; la preselección ocurre antes de renderizar; el cambio de rol solo vuelve a renderizar la vista activa; no hay round-trips ni cálculos repetidos innecesarios. |
| Quality Standards | PASS | Se actualizan `data-model.md`, `contracts/`, `quickstart.md` y `README.md` cuando cambia el comportamiento. No existe lint/typecheck configurado; se declara explícitamente. |
| Development Workflow | PASS | Incrementos separados por historia: base de roles/permisos, Barista, Cliente, licencias y encabezado. Cada incremento conserva los datos previos y tiene verificación propia. |
| Governance | PASS | No se modifica la constitución. La restricción de `003` de «no nuevas claves» queda explícitamente superada por `004` solo para las dos colecciones nuevas, con justificación registrada en `research.md`. |

**Resultado post-diseño (Phase 1)**: PASS sin violaciones de constitución. No se requiere `Complexity Tracking`.

## Project Structure

### Documentation (this feature)

```text
specs/004-roles-cliente-licencias-ui/
├── spec.md                    # Especificación funcional
├── plan.md                    # Este archivo (/speckit.plan)
├── research.md                # Decisiones de Phase 0
├── data-model.md              # Entidades, campos, reglas y estados
├── quickstart.md              # Guía de validación ejecutable
├── contracts/
│   ├── role-permissions.md    # Matriz de roles, preselección y encabezado
│   ├── storage-contracts.md   # Claves, shapes, precarga y validaciones
│   ├── ui-contracts.md        # Vistas, IDs, textos y estados
│   └── availability-contract.md # Derivación de disponibilidad y efecto en mediciones
├── checklists/
│   └── requirements.md        # Checklist de calidad de la spec
└── tasks.md                   # Tareas de implementación (no creadas por /speckit.plan)
```

### Source Code (repository root)

```text
index.html                          # Rol Cliente, navegación, vista de atención, panel de licencias y ayuda dinámica
src/
├── main.js                         # Punto de entrada; boot(RRHH_CONFIG) sin cambios
├── app.js                          # Orquestación: preselección, matriz de roles, eventos y render
├── roles.js                        # Roles, permisos, alcance y descripción de rol
├── storage.js                      # Persistencia y reglas existentes; conserva las siete claves
├── availability.js                 # Nuevo: estado derivado, primer disponible y puerta de medición
├── license-storage.js              # Nuevo: CRUD, validación y semilla de Licencias Médicas
├── client-ratings.js               # Nuevo: CRUD, validación y semilla de evaluaciones del Cliente
├── module-config.js                # Configuración RRHH existente; sin custom fields nuevos
└── components/
    ├── help-text.js                # Textos por vista, ROLE_HELP y ayuda dinámica
    ├── dashboard.js                # Panel y Acciones rápidas filtradas por rol
    ├── shell.js                    # Navegación y etiquetas por rol
    ├── document-form.js            # Selector de trabajador filtrado por disponibilidad
    ├── entity-table.js             # Badges de licencia en Personal (si aplica según estructura actual)
    └── assignment-table.js         # Badges de licencia en Asignaciones (si aplica según estructura actual)
tests/
├── unit/                           # roles, disponibilidad, licencias, ratings y semillas
└── integration/                    # role-access, cliente, licencias, panel y encabezado
dist/                               # Generado por npm run build; no editar a mano
```

**Structure Decision**: Se mantiene el proyecto único de frontend local del repositorio. No se crean paquetes, backend ni dependencias. Los módulos nuevos se limitan a reglas que no caben naturalmente en `roles.js` ni en `storage.js` sin mezclar responsabilidades. `entity-table.js` y `assignment-table.js` representan el punto de render existente de listados; si el listado se genera dentro de `app.js`, los badges se integran allí sin crear un archivo nuevo.

## Complexity Tracking

No se identificaron violaciones de la constitución; no se requieren justificaciones adicionales. La incorporación de dos claves nuevas se evalúa en `research.md` como extensión controlada y necesaria, no como violación de principios.
