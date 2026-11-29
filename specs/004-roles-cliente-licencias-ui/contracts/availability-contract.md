# Contrato de disponibilidad y efecto en mediciones — Feature `004-roles-cliente-licencias-ui`

**Feature**: `specs/004-roles-cliente-licencias-ui/spec.md`  
**Rama**: `006-roles-cliente-licencias-ui`  
**Fecha**: 2026-11-29  
**Alcance**: derivación del estado de disponibilidad, preselección y puerta de registrabilidad de mediciones. No persiste estado calculado.

## 1. Funciones de dominio

| Función | Entrada | Salida | Uso |
|---|---|---|---|
| `activeAuthorizedLeave(entityId, fecha)` | `entity_id` y fecha `AAAA-MM-DD` | Licencia `autorizada` vigente o `null` | Personal, Asignaciones, panel y formularios |
| `availabilityFor(entity, fecha)` | Trabajador y fecha | `{ estado, licencia }`, donde `estado` es uno de los cuatro estados oficiales | Badges y preselección |
| `firstAvailableWorker(entities, fecha)` | Arreglo de Personal en su orden actual | Primer `entity_id` disponible o `''` | Preselección del Barista |
| `isWorkerMeasurable(entity, fecha)` | Trabajador y fecha | `true` si es medible; `false` para Inactivo o reposo total vigente | `document-form` y validación |
| `leaveOverlapsPeriod(licencia, periodo)` | Licencia y periodo `AAAA-MM` | `true` si la licencia toca al menos un día del mes | Bloqueo de medición |

Las fechas se comparan como cadenas `AAAA-MM-DD`; `fechaFin === null` equivale a `9999-12-31`. El periodo se resuelve con los límites del mes ya existentes (`monthBounds()`), sin cambiar las reglas de `002`.

## 2. Precedencia del estado

| Prioridad | Condición | Estado | Valor de `data-availability` |
|---|---|---|---|
| 1 | `estadoLaboral === 'Inactivo'` | `Inactivo` | `inactivo` |
| 2 | Licencia autorizada de reposo total vigente | `No disponible — Licencia médica` | `no-disponible-licencia` |
| 3 | Licencia autorizada de reposo parcial vigente | `Jornada reducida — Licencia médica` | `jornada-reducida-licencia` |
| 4 | Ninguna de las anteriores | `Disponible` | `disponible` |

Una licencia `pendiente`, `rechazada` o `finalizada` se muestra en el registro, pero no cambia el estado. Si hay dos licencias autorizadas vigentes del mismo tipo, se conserva un único estado y se emite una advertencia; no se duplica la ausencia.

## 3. Contrato de UI para badges

| Superficie | Elemento | Regla |
|---|---|---|
| Personal | Badge junto al nombre en cada fila del listado y sufijo en `#edit-entity` | Muestra el estado derivado; si hay licencia vigente, incluye las fechas en el título del badge. |
| Asignaciones | Badge en cada elemento de `#assignment-list` y sufijo en `#assignment-entity-filter` | Mismo estado que Personal; la asignación histórica permanece visible aunque el trabajador esté con licencia. |
| Panel | `#dashboard-availability` | Para Barista, estado del trabajador seleccionado. Para Administrador/Supervisor, resumen «Disponibles: X · Con licencia médica: Y» sobre el conjunto visible. |
| Formulario de medición | Opciones de `#document-entity` y `#edit-document` | Los trabajadores no medibles se etiquetan con su estado y no se pueden guardar como nuevas mediciones. |

El badge usa siempre la misma cadena visible en las tres superficies. El título/ayuda del badge explica que la licencia no elimina asignaciones ni borra evaluaciones históricas.

## 4. Preselección del Barista

1. Al entrar al rol `barista`, si `baristaEntityId` apunta a un trabajador `Activo` y con estado distinto de `No disponible — Licencia médica`, se conserva.
2. Si no, se elige `firstAvailableWorker()`.
3. Si el resultado es `''`, se muestra el mensaje del contrato de roles y no se preselecciona a un trabajador inactivo ni con reposo total.
4. El trabajador con `Jornada reducida — Licencia médica` se puede preseleccionar, pero el badge debe quedar visible en el panel.
5. La operación no modifica registros de negocio y no sustituye una elección manual válida.

## 5. Puerta de medición

| Situación | Resultado |
|---|---|
| Nueva medición para trabajador con licencia total vigente en el periodo | Bloqueo antes de guardar; mensaje «El trabajador está con licencia médica de reposo total en este período; no se puede registrar una medición nueva.» |
| Corrección de medición histórica fuera del periodo de licencia | Permitida según permisos de rol; conserva `folio` y `periodo`. |
| Corrección que mueve la medición a un periodo cubierto por licencia total | Bloqueo con el mismo mensaje; no se guarda cambio parcial. |
| Licencia parcial vigente | Medición permitida; se muestra «Jornada reducida — Licencia médica» y no se altera automáticamente la meta esperada. |
| Licencia futura, pendiente, rechazada o finalizada | No bloquea la medición. |

El guardián se ejecuta en el formulario y de nuevo en la validación de persistencia; ambas comparten el mensaje.

## 6. Coherencia entre vistas

| Regla verificable | Criterio |
|---|---|
| Mismo trabajador, misma fecha, mismo estado | 100% de coincidencia entre Personal, Asignaciones y panel (SC-005). |
| Trabajadores con reposo total vigente preseleccionados | 0 (SC-001, SC-005). |
| Indicadores históricos de un trabajador con licencia | Se conservan; nunca se sustituyen por cero (FR-015). |
| Licencia registrada sobre datos previos | No modifica trabajadores, asignaciones, mediciones ni metas (FR-019, FR-022). |

## 7. Trazabilidad

| Requisitos | Contrato |
|---|---|
| FR-003, FR-004 | §4 |
| FR-012, FR-013, FR-015 | §1, §2, §3 y §5 |
| FR-020, FR-021 | §5 |
| SC-001, SC-005, SC-006, SC-009 | §2, §4 y §6 |
