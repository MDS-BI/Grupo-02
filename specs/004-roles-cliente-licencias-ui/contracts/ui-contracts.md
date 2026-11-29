# Contrato de interfaz y navegación — Feature `004-roles-cliente-licencias-ui`

**Feature**: `specs/004-roles-cliente-licencias-ui/spec.md`  
**Rama**: `006-roles-cliente-licencias-ui`  
**Fecha**: 2026-11-29  
**Alcance**: IDs del DOM, enrutado, formularios, visibilidad por rol y orden de render. Complementa `role-permissions.md`, `storage-contracts.md` y `availability-contract.md`.

## 1. Elementos nuevos del DOM

| ID | Ubicación | Finalidad |
|---|---|---|
| `role-help` | Dentro de `#role-controls`, junto a `#role-scope` | Ayuda compacta del rol activo. |
| `dashboard-availability` | `#view-dashboard`, antes de `.stat-grid` | Estado de disponibilidad o resumen agregado. |
| `license-form` | Tarjeta «Licencias médicas (US7)» dentro de `#view-entities` | Registrar/corregir licencias. |
| `license-entity` | `#license-form` | Selecciona trabajador existente. |
| `license-start` / `license-end` | `#license-form` | Fechas `date`. |
| `license-type` | `#license-form` | `total` o `parcial`. |
| `license-status` | `#license-form` | `pendiente`, `autorizada`, `rechazada`, `finalizada`. |
| `license-error` / `license-submit` | `#license-form` | Errores y guardado. |
| `license-list` / `license-empty` | `#view-entities` | Historial de licencias y estado vacío. |
| `nav-client` | `#side-nav` | Entrada «Atención al cliente». |
| `view-client` | `#app` | Vista exclusiva del Cliente. |
| `client-form` | `#view-client` | Formulario anónimo de evaluación. |
| `client-department` | `#client-form` | `Barra`, `Cocina` o `Salón`. |
| `client-score` | `#client-form` | Entero `1`–`5`. |
| `client-comment` | `#client-form` | Comentario opcional, máximo 240 caracteres. |
| `client-date` | `#client-form` | Fecha no futura. |
| `client-error` / `client-submit` | `#client-form` | Errores y guardado. |
| `client-summary` / `client-list` / `client-empty` | `#view-client` | Resumen agregado, último comentario y estado vacío. |

Los IDs existentes no se renombran. No se crea una vista `#view-licenses` ni una entrada de menú adicional para licencias: el módulo sigue siendo `entities`.

## 2. Enrutado y visibilidad

| Rol | Entradas visibles en `#side-nav` | Vistas `hidden = false` después de `showModule()` |
|---|---|---|
| `administrador` | Panel, Personal, Evaluaciones, Áreas de trabajo, Asignaciones, Historial, Evolución, Búsqueda, Atención al cliente | El módulo activo; `view-client` accesible solo por `nav-client`. |
| `supervisor` | Panel, Medición, Historial por área/turno, Evolución por área/turno | `dashboard`, `documents`, `history`, `evolution`. |
| `barista` | Panel, Mis evaluaciones, Mi desempeño, Mi evolución | `dashboard`, `history`, `evolution`. |
| `cliente` | Atención al cliente | Solo `view-client`. |

`MODULES` incluye `client` y `VIEWS.client = '#view-client'`. `showModule(name)` aplica:

1. Si el módulo no está en `MODULES`, usa `dashboard`.
2. Si `allowedModules(roleState)` no contiene el módulo, usa `allowedModules(roleState)[0]`.
3. Para `cliente`, fuerza `client` aunque se pida `dashboard` por URL, acción rápida o estado previo.
4. Oculta todas las vistas excepto la activa y actualiza `aria-current`/`#route-announcer`.
5. Ejecuta `applyHelpText(qs(VIEWS[name]))` al final.

`applyLabels()` debe ejecutarse antes de la pasada final de `applyRolePermissions()`; de lo contrario, el bucle genérico de `.rrhh-nav` podría mostrar entradas no permitidas.

## 3. Orden de inicialización y cambios de rol

| Momento | Orden obligatorio |
|---|---|
| `boot()` | Cargar configuración → semilla base → semilla de feature → normalizar rol → `applyLabels()` → `applyRoleControls()` → `applyRolePermissions()` → `ensureBaristaWorkerSelection()` → `showModule()` |
| `handleRoleChange()` | Guardar `rolActivo` → `ensureBaristaWorkerSelection()` → `applyRoleControls()` → `applyRolePermissions()` → `refreshAfterRoleChange()` |
| `handleRoleContextChange()` | Guardar contexto → `ensureBaristaWorkerSelection()` si aplica → `applyRoleControls()` → `applyRolePermissions()` → `refreshAfterRoleChange()` |
| Licencia que inhabilita al Barista seleccionado | Recalcular disponibilidad → `ensureBaristaWorkerSelection()` → `renderDashboard()` → `applyRoleHelp()` |

`refreshAfterRoleChange()` conserva su lista actual y además llama a `renderDashboard()` para `#dashboard-availability`. Ningún cambio de rol elimina ni reescribe colecciones.

## 4. Contrato del formulario de licencias

| Paso | Comportamiento |
|---|---|
| Apertura | `startLicenseEdit()` rellena los cinco campos desde el registro. `clearLicenseForm()` restablece `license-entity` y fechas vacías, `license-type = 'total'`, `license-status = 'pendiente'`. |
| Guardado | `handleLicenseSubmit(ev)` previene el submit, comprueba `canPerform(roleState, 'license:write')`, valida con `validateLicense()` y escribe con `addLicense()`/`updateLicense()`. |
| Error de permiso | Muestra el mensaje de `role-permissions.md` en `#license-error`; no se escribe. |
| Error de validación | Muestra errores en español en `#license-error`; no se escribe. |
| Éxito | Limpia formulario, refresca `#license-list`, `#dashboard-availability` y selects de personal/asignaciones. |
|Historial| Cada elemento de `#license-list` muestra trabajador, fechas, `tipoReposo`, `estado` y badges de disponibilidad derivada. |
| Prohibido | Campos de diagnóstico, observaciones clínicas, botón de eliminación o edición de licencia `finalizada`. |

El reposo total no elimina asignaciones ni evaluaciones históricas; solo cambia el badge y la puerta de medición.

## 5. Contrato de la vista del Cliente

| Paso | Comportamiento |
|---|---|
| Carga | `populateClientDepartments()` llena `client-department` con `Barra`, `Cocina`, `Salón`; `client-date` se inicializa con la fecha local actual; `client-score` usa `1` por defecto. |
| Guardado | `handleClientRatingSubmit(ev)` previene el submit, exige `canPerform(roleState, 'client:rate')`, valida con `validateClientRating()` y llama a `addClientRating()`. |
| Éxito | Reinicia puntuación a `5`, comentario vacío y fecha actual; actualiza `client-summary` y `client-list`. |
| Resumen | `client-summary` muestra promedio de `puntuacion`, total de evaluaciones y una barra por área; nunca número de trabajadores ni nombres. |
| Último comentario | `client-list` muestra como máximo los comentarios `origen: 'cliente'` más recientes, sin `entity_id`. |
| Aislamiento | No existen enlaces a Personal, Evaluaciones, Metas, Asignaciones ni Licencias desde `view-client`. |

El formulario usa etiquetas visibles y `aria-describedby="client-error"`; el error se anuncia con `aria-live="polite"`.

## 6. Mensajes y estados

| Superficie | Regla |
|---|---|
| `#storage-error` | Se usa para fallos de almacenamiento y deny de rol; se limpia al corregir la causa. |
| `#license-error`, `#client-error` | Errores de campo; nunca contienen términos clínicos. |
| `#partial-data-notice`, `#incomplete-context-notice` | Mantienen su comportamiento actual; el Cliente nunca las ve. |
| `#client-empty`, `#license-empty` | `hidden = false` solo cuando la colección correspondiente está vacía. |
| `#dashboard-availability` | `hidden = false` para todos los roles con panel; contenido según `availability-contract.md`. |

## 7. Criterios verificables de UI

1. Cambiar a `barista` deja 4 entradas visibles en el menú y oculta `action-new-entity`, `action-open-entities`, `action-load-demo`, `action-new-document` y `action-find`.
2. Cambiar a `cliente` deja visible solo `#view-client`; `#role-controls` sigue accesible para volver a otro rol.
3. `#role-help` contiene un solo texto de ayuda; al cambiar de rol cambia por el correspondiente, sin acumulación.
4. Las opciones de `#role-select` son cuatro y la nueva no desplaza ni recorta los selectores de contexto.
5. Un trabajador con licencia total vigente figura en `#license-list`, aparece no medible en `#document-entity` y no puede preseleccionarse para Barista.
6. Ninguna vista del Cliente contiene `Entity`, `LicenciaMedica`, `metas_consolidadas` ni nombres de la semilla de personal.

## 8. Trazabilidad

| Requisitos | Contrato |
|---|---|
| FR-001 a FR-006 | §2 y §3 |
| FR-009, FR-010, FR-011, FR-014 | §4 |
| FR-016, FR-017, FR-018, FR-021 | §5 |
| SC-002, SC-007, SC-008, SC-009 | §3 y §7 |
