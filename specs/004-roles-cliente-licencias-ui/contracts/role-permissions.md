# Contrato de roles, permisos y encabezado — Feature `004-roles-cliente-licencias-ui`

**Feature**: `specs/004-roles-cliente-licencias-ui/spec.md`  
**Rama**: `006-roles-cliente-licencias-ui`  
**Fecha**: 2026-11-29  
**Alcance**: matriz de cuatro roles, preselección del Barista, ocultación/bloqueo de accesos y ayuda dinámica del encabezado. No hay API HTTP ni autenticación real.

## 1. Contrato del selector de rol

| Rol (valor) | Etiqueta visible | Selección inicial |
|---|---|---|
| `administrador` | `Administrador / Gerente de Cafetería` | Predeterminado cuando no hay estado guardado válido. |
| `supervisor` | `Jefe de Turno / Supervisor` | — |
| `barista` | `Barista / Trabajador (Solo lectura)` | — |
| `cliente` | `Cliente / Evaluación de atención` | — |

**Postcondición**: el selector contiene exactamente esas cuatro opciones, en ese orden. Un valor guardado no reconocido se ajusta a `administrador` sin borrar datos de negocio. El texto de ayuda del selector indica que el cambio es demostrativo, no que autentique identidad.

## 2. Matriz de módulos y acciones

| Rol | Módulos visibles | Acciones permitidas | Contexto requerido |
|---|---|---|---|
| `administrador` | `dashboard`, `entities`, `departments`, `assignments`, `documents`, `history`, `evolution`, `search`, `client` | Todas las acciones existentes; además `license:write` y `license:read`; `client:read`. `client:rate` no se habilita para conservar anonimidad. | Ninguno |
| `supervisor` | `dashboard`, `documents`, `history`, `evolution` | `measurement:write` y `availability:read` solo dentro de `supervisorArea` + `supervisorTurno`. | Área y turno |
| `barista` | `dashboard`, `history`, `evolution` | Solo lectura de su trabajador y `availability:read` de ese trabajador. | `baristaEntityId` válido y disponible para preselección |
| `cliente` | `client` | `client:rate` y consulta de la vista de atención. Ninguna acción sobre personal, licencias, mediciones o metas. | Ninguno |

**Reglas de bloqueo**:

1. La visibilidad se decide con `allowedModules(roleState)`; una acción no listada no se habilita aunque el botón se invoca por otro medio.
2. `canPerform()` DEBE evaluarse por acción explícita. El rol administrativo no implica automáticamente `client:rate`.
3. Todo guardián se ejecuta antes de escribir; si falla, se muestra un mensaje en español y no se guarda nada parcial.
4. Al seleccionar `cliente`, la navegación se fuerza a `client`. Al salir de `cliente`, se cierra cualquier formulario no autorizado.
5. El alcance de supervisor continúa resolviéndose desde la asignación histórica, nunca desde `Entity.departamentoId`.

## 3. Ocultación de accesos administrativos para Barista

| Superficie | IDs | Comportamiento con `barista` |
|---|---|---|
| Menú lateral | `nav-entities`, `nav-departments`, `nav-assignments`, `nav-search`, `nav-client` | `hidden = true`; tampoco se renderizan sus subpestañas. |
| Acciones rápidas | `action-new-entity`, `action-open-entities`, `action-load-demo`, `action-new-document`, `action-find`, `action-open-client` | `hidden = true`. |
| Acciones rápidas permitidas | `action-open-history` | Visible como «Mi desempeño». |
| Invocación directa | Cualquier módulo/acción excluida | Bloqueada por `allowedModules()`/`canPerform()` con mensaje «Tu rol no permite esta acción…». |

El menú lateral del Barista contiene solo Panel, Mi desempeño y Mi evolución. La tarjeta de metas globales, los formularios de personal, áreas, asignaciones y licencias permanecen ocultos.

## 4. Preselección del trabajador del Barista

| Operación | Contrato |
|---|---|
| `firstAvailableWorker(entities, licenses, fecha)` | Devuelve el primer `entity_id` cuyo trabajador esté `Activo` y cuya disponibilidad no sea `No disponible — Licencia médica`, respetando el orden del arreglo de Personal. Devuelve `''` si no hay ninguno. |
| `ensureBaristaWorkerSelection()` | Si `rolActivo !== 'barista'`, no hace nada. Si `baristaEntityId` es válido y disponible, lo conserva. Si no, lo sustituye por `firstAvailableWorker()` y persiste el estado de rol. |
| Momentos de aplicación | Al arrancar con rol `barista` guardado, al cambiar a `barista`, y cuando una licencia vigente deja al trabajador seleccionado no disponible. |
| Prohibición | No se ejecuta en cada render ni sobrescribe una elección manual válida. |
| Panel resultante | `stat-documents`, actividad y gráficos usan los documentos del trabajador seleccionado. Si no hay mediciones, se muestra el estado vacío explicativo, nunca un cero ficticio. |

**Invariante**: el cambio de rol y la preselección no modifican trabajadores, asignaciones, mediciones, metas ni licencias; solo actualizan el estado demostrativo de rol.

## 5. Contrato de la barra de rol activo

| Elemento | Contenido |
|---|---|
| `#role-select` | Cuatro opciones exactas del §1. |
| `#role-scope` | `Rol activo: <etiqueta> · <descripción de alcance>`. Para `cliente`: «Solo atención al cliente». |
| `#role-help` | Exactamente una descripción breve del rol activo. Se actualiza en el mismo evento que `#role-select`. |
| `role-select` (`data-help`) | Texto neutro: «El cambio de rol es demostrativo, no solicita contraseña ni altera los datos». No enumera los demás roles. |

**Mapa `ROLE_HELP`**:

| Rol | Texto de ayuda |
|---|---|
| `administrador` | «Gestiona personal, áreas de trabajo y metas; también puede consultar la atención.» |
| `supervisor` | «Mide y consulta solo el área y el turno que ha elegido.» |
| `barista` | «Consulta solo tu desempeño; no puedes modificar datos.» |
| `cliente` | «Evalúa la atención por área de trabajo; no ves datos de personal.» |

**Reglas de compactación**:

1. En un instante dado solo existe un nodo `#role-help` y contiene solo el texto del rol activo.
2. Los textos de los otros roles no aparecen en la barra ni en ayudas adyacentes al selector.
3. Los controles `select` mantienen su tamaño habitual; la barra usa salto de línea controlado para la ayuda, sin recortes ni superposición.
4. `applyHelpText(document)` no inyecta textos de roles en `data-help="role-select"`.

## 6. Contrato de mensajes

| Situación | Mensaje esperado (contenido mínimo) |
|---|---|
| Acción administrativa con Barista | «Tu rol no permite esta acción. Cambia a un rol con permisos o consulta tu desempeño.» |
| Acción fuera del alcance con Cliente | «Tu rol solo permite consultar y evaluar la atención por área de trabajo.» |
| Sin trabajadores disponibles | «No hay personal disponible para mostrar. Revisa licencias vigentes o estado laboral.» |
| Trabajador sin mediciones | «Este trabajador no tiene evaluaciones registradas todavía.» |
| Medición en licencia total | «El trabajador está con licencia médica de reposo total en este período; no se puede registrar una medición nueva.» |

Los mensajes usan la terminología oficial y no contienen caracteres dañados ni referencias a detalles de implementación.

## 7. Trazabilidad

| Requisitos | Contrato |
|---|---|
| FR-001, FR-002 | §1 y §2 |
| FR-003 a FR-006 | §3 y §4 |
| FR-007 | §2 y §6 |
| FR-017, FR-018 | §5 |
| FR-020, FR-021 | §2 y §6 |
| SC-001, SC-002, SC-007, SC-009 | §1 a §5 |
