# Modelo de Datos — Feature `004-roles-cliente-licencias-ui`

**Funcionalidad**: `specs/004-roles-cliente-licencias-ui/spec.md`  
**Rama**: `006-roles-cliente-licencias-ui`  
**Fecha**: 2026-11-29  
**Estado**: Diseño de Phase 1; conserva el MER de nueve entidades de `001` y el modelo operativo de `002`/`003`, con dos colecciones nuevas aditivas.

## 1. Propósito y alcance

Define los datos, validaciones y estados para:

1. Preseleccionar al primer trabajador disponible en el rol Barista/Trabajador.
2. Incorporar el rol Cliente y sus evaluaciones anónimas por departamento.
3. Registrar Licencias Médicas (US7) en su dimensión operativa y derivar su efecto en la disponibilidad.
4. Mostrar una ayuda única por rol en la barra superior.

No se alteran los esquemas de `Entity`, `Document`, `Departamento`, `Historial_Departamento`, metas globales ni metas consolidadas. No se añaden credenciales ni se modifica `RRHH_CONFIG.customFields`. Solo se crean las colecciones `LicenciaMedica` y `EvaluacionCliente` y se amplía el enum de `rolActivo`.

## 2. Convenciones obligatorias

| Concepto | Valores permitidos | Uso en interfaz |
|---|---|---|
| Departamento | `Barra`, `Cocina`, `Salón` | Etiqueta «Área de trabajo» |
| Cargo | `Barista`, `Cajero`, `Mesero`, `Cocinero`, `Encargado` | Etiqueta «Cargo» |
| Turno | `Mañana`, `Tarde` | Etiqueta «Turno» |
| Período | `AAAA-MM` válido, derivado de `startDate` | Etiqueta «Período» |
| Rol activo | `administrador`, `supervisor`, `barista`, `cliente` | Etiqueta «Rol activo» |
| Tipo de reposo | `total`, `parcial` | Etiqueta «Tipo de reposo» |
| Estado de licencia | `pendiente`, `autorizada`, `rechazada`, `finalizada` | Etiqueta «Estado de tramitación» |
| Puntuación Cliente | Entero `1` a `5` | Etiqueta «Evaluación de atención» |
| Disponibilidad | `Disponible`, `No disponible — Licencia médica`, `Jornada reducida — Licencia médica`, `Inactivo` | Badge en Personal, Asignaciones y panel |

Los textos `Caja`, `Supervisión` como área de trabajo y «cinco áreas de trabajo» siguen prohibidos en datos, etiquetas y documentación. La palabra «área» se conserva solo como rótulo de interfaz y en la frase «Área de trabajo».

## 3. Entidades existentes sin cambio de esquema

### 3.1. Trabajador — `Entity`

Se conserva la estructura de `002`/`003`. Campos relevantes:

| Campo | Tipo | Regla |
|---|---|---|
| `entity_id` | string | Único e inmutable; referenciado por asignaciones, mediciones y licencias. |
| `name`, `surname` | string | Requeridos; se muestran juntos. |
| `code` | string | `EMP-001` … `EMP-006` en la semilla base. |
| `cargo` | string | Uno de los cinco cargos oficiales. |
| `estadoLaboral` | string | `Activo` o `Inactivo`; participa en la disponibilidad derivada. |
| `fechaIngreso` | string `AAAA-MM-DD` | Conservada; no se modifica por licencias. |
| `departamentoId` | string | Informativo; el alcance operativo sigue usando la asignación histórica. |

La disponibilidad no se persiste en `Entity`; se calcula al consultar (§5).

### 3.2. Departamento, asignación, medición y metas

Se mantienen tal como están documentadas en `specs/003-cafe-shift-role-ui/data-model.md:47-95`:

- `Departamento`: solo Barra, Cocina y Salón.
- `Historial_Departamento`: asignación histórica con `fecha_inicio` y `fecha_fin` opcional.
- `Document`: medición con `folio`, `entity_id`, `asignacionId`, `turno`, `meta`, `resultado` y evaluaciones cualitativas 1-5.
- `Meta global` y `metas_consolidadas`: sin cambios; las consolidadas permanecen ocultas.

La licencia autorizada de reposo total no elimina asignaciones ni borra mediciones: solo impide generar nuevas mediciones en el periodo cubierto.

## 4. Entidades nuevas

### 4.1. Licencia médica — `LicenciaMedica`

Colección persistida en `erp_base_module:licencias_medicas`.

| Campo | Tipo | Regla |
|---|---|---|
| `id` | string | Generado; único e inmutable. |
| `entity_id` | string | Referencia obligatoria a `Entity.entity_id` existente. |
| `fechaInicio` | string `AAAA-MM-DD` | Obligatoria y válida. |
| `fechaFin` | string `AAAA-MM-DD` \| null | Opcional; si existe, debe ser válida y no anterior a `fechaInicio`. `null` significa vigencia abierta. |
| `tipoReposo` | string | `total` o `parcial`. |
| `estado` | string | `pendiente`, `autorizada`, `rechazada` o `finalizada`. |
| `createdAt`, `updatedAt` | string | Marcas de auditoría de la demostración. |

**Campos prohibidos**: diagnóstico, enfermedad, exámenes, tratamientos, antecedentes clínicos, keys clínicas y cualquier campo libre con esos términos. No existe campo `observaciones` en esta entidad.

**Transiciones de estado**:

| Desde | Hacia | Efecto |
|---|---|---|
| `pendiente` | `autorizada`, `rechazada` | La disponibilidad solo cambia si pasa a `autorizada` y el periodo incluye hoy. |
| `autorizada` | `finalizada` | Deja de afectar la disponibilidad; el registro y las fechas se conservan. |
| `rechazada` | `pendiente` | Corrección de tramitación; no afecta disponibilidad. |
| `finalizada` | — | Estado terminal; no se reabre en esta feature. |

Fechas y tipo se pueden corregir mientras el estado no sea `finalizada`. Cambiar el estado no borra fechas ni crea un registro nuevo.

### 4.2. Evaluación del Cliente — `EvaluacionCliente`

Colección persistida en `erp_base_module:evaluaciones_cliente`.

| Campo | Tipo | Regla |
|---|---|---|
| `id` | string | Generado; único e inmutable. |
| `departamento` | string | Uno de `Barra`, `Cocina`, `Salón`. |
| `puntuacion` | number | Entero de `1` a `5`. |
| `comentario` | string \| null | Opcional, máximo 240 caracteres; no identifica trabajadores ni incluye datos clínicos. |
| `fecha` | string `AAAA-MM-DD` | Obligatoria, válida y no futura. |
| `origen` | string | `demo` para precarga ficticia; `cliente` para evaluación registrada en la vista. |
| `createdAt`, `updatedAt` | string | Marcas de auditoría de la demostración. |

No existe `entity_id`: la evaluación es anónima y de departamento. No se utiliza como medición de productividad ni entra en metas consolidadas.

## 5. Estado derivado de disponibilidad

### 5.1. Regla de cálculo

Para un trabajador en una fecha determinada:

1. Si `estadoLaboral === 'Inactivo'` ⇒ `Inactivo`.
2. Si existe licencia con `estado === 'autorizada'`, `tipoReposo === 'total'` y periodo que incluya la fecha ⇒ `No disponible — Licencia médica`.
3. Si existe licencia con `estado === 'autorizada'`, `tipoReposo === 'parcial'` y periodo que incluya la fecha ⇒ `Jornada reducida — Licencia médica`.
4. En otro caso ⇒ `Disponible`.

Una licencia con `fechaFin === null` se considera vigente hacia adelante. Si coinciden dos licencias autorizadas del mismo tipo, se muestra una sola vez el estado y se emite una advertencia de solapamiento; no se duplica la ausencia ni se altera el indicador de productividad.

### 5.2. Consultas derivadas

| Consulta | Resultado | Consumidores |
|---|---|---|
| `activeAuthorizedLeave(entityId, fecha)` | Licencia autorizada vigente o `null` | Personal, Asignaciones, panel, formulario de medición |
| `availabilityFor(entityId, fecha)` | Uno de los cuatro estados | Mismos consumidores |
| `firstAvailableWorker(entities, licenses, fecha)` | Primer `entity_id` activo y no `No disponible`, en el orden de `loadEntities()` | Preselección Barista |
| `isWorkerMeasurable(entityId, fecha)` | `false` para Inactivo o reposo total vigente | `document-form`, `assertCanEditDocument()` |
| `visibleEntities()` / `visibleDocuments()` | Filtrado por rol existente, más disponibilidad solo donde aplique | `app.js` |

El reposo parcial es medible; la interfaz debe mostrar la advertencia «Jornada reducida — Licencia médica» junto al trabajador.

## 6. Estado ampliado de rol activo

Persistido en `erp_base_module:rol_activo` con la misma clave de siempre:

```json
{
  "rolActivo": "barista",
  "supervisorArea": "",
  "supervisorTurno": "",
  "baristaEntityId": "EMP-001"
}
```

| Campo | Regla |
|---|---|
| `rolActivo` | `administrador`, `supervisor`, `barista` o `cliente`; inválido ⇒ `administrador`. |
| `supervisorArea` | `Barra`, `Cocina` o `Salón` cuando `rolActivo === 'supervisor'`. |
| `supervisorTurno` | `Mañana` o `Tarde` cuando `rolActivo === 'supervisor'`. |
| `baristaEntityId` | Debe referenciar un `Entity.entity_id` existente; si no está disponible, se sustituye por `firstAvailableWorker()`. |

No se añade un campo para el Cliente: su vista no depende de un trabajador ni de un departamento elegido. `ROLE_HELP` es derivado y no persistido.

## 7. Dataset simulado

### 7.1. Dataset base (sin cambios)

6 trabajadores en el orden de `src/storage.js:1163-1170`, 3 departamentos, 6 asignaciones y 12 mediciones en dos períodos. El primer trabajador, Camila Rojas (`EMP-001`), permanece disponible y con mediciones para garantizar SC-001.

### 7.2. Licencias de demostración

Se resuelven por `code` durante la siembra y se persisten por `entity_id`:

| Trabajador | Tipo | Estado | Periodo relativo | Propósito |
|---|---|---|---|---|
| Valentina Soto (`EMP-003`) | `total` | `autorizada` | `hoy - 2 días` a `hoy + 5 días` | Demuestra no disponibilidad y exclusión de preselección. |
| Matías Herrera (`EMP-004`) | `parcial` | `autorizada` | `hoy - 1 día` a `hoy + 3 días` | Demuestra jornada reducida sin exclusiones. |

Si esos trabajadores no existen, la siembra de licencias se omite; nunca crea huérfanos.

### 7.3. Evaluaciones Cliente de demostración

Seis registros con `origen: 'demo'` y `fecha = hoy`: dos por departamento, con puntuaciones `5/4` en Barra, `4/3` en Cocina y `5/4` en Salón. Los comentarios son ficticios, breves y no nombran trabajadores.

## 8. Reglas de precarga

1. `needsCoreDemoSeed()` conserva la comprobación actual de las seis colecciones base (`src/storage.js:1136-1145`).
2. `seedDemoDataIfEmpty()` mantiene la precarga base previa a renderizar.
3. `seedFeatureDemoDataIfEmpty()` se ejecuta después: siembra evaluaciones Cliente solo si su clave está vacía y licencias solo si su clave está vacía y hay trabajadores.
4. Las semillas nuevas nunca sobrescriben registros existentes del mismo tipo.
5. `loadDemoData({ force: true })` continúa siendo el reemplazo manual confirmado; ahora incluye las dos claves nuevas en la limpieza para evitar referencias rotas.
6. `rol_activo` nunca se borra ni se fuerza a `administrador` durante la precarga.

## 9. Transiciones y estados de interfaz

| Estado | Causa | Resultado observable |
|---|---|---|
| Barista sin selección válida | Rol `barista` con `baristaEntityId` vacío, inexistente o no disponible | Se preselecciona el primer disponible; si no hay, estado vacío explicativo. |
| Barista con selección manual válida | Usuario eligió trabajador disponible | Se conserva el valor tras cambios de rol; el panel muestra sus indicadores. |
| Cliente activo | `rolActivo === 'cliente'` | Solo vista «Atención al cliente»; navegación forzada a esa vista. |
| Licencia total autorizada vigente | Fecha actual dentro del periodo | Badge «No disponible — Licencia médica»; exclusión de preselección y de nuevas mediciones. |
| Licencia parcial autorizada vigente | Fecha actual dentro del periodo | Badge «Jornada reducida — Licencia médica»; medición permitida con advertencia. |
| Licencia pendiente/rechazada/finalizada | Estado distinto de `autorizada` | Visible en Personal/Asignaciones; sin efecto en disponibilidad. |
| Acción no permitida | Rol sin permiso | Botón oculto o deshabilitado; invocación directa bloqueada con mensaje y sin cambios parciales. |
| Cambio de rol con formulario abierto | Usuario cambia `rolActivo` | Se limpia el formulario no autorizado; vistas, ayudas y datos se actualizan de inmediato. |

## 10. Reglas de validación adicionales

| Campo o regla | Validación |
|---|---|
| Licencia: trabajador | Debe existir y estar seleccionado. |
| Licencia: fecha de inicio | Obligatoria y válida (`AAAA-MM-DD`). |
| Licencia: fecha de término | Opcional; si existe, válida y no anterior al inicio; `null` = vigencia abierta. |
| Licencia: tipo y estado | Deben pertenecer a los enum oficiales. |
| Licencia: privacidad | Se rechazan claves y términos clínicos; no hay campo libre. |
| Solapamiento de licencias | Permitido con advertencia; la disponibilidad es booleana, no acumulativa. |
| Evaluación Cliente: departamento | Debe ser Barra, Cocina o Salón. |
| Evaluación Cliente: puntuación | Entero de 1 a 5. |
| Evaluación Cliente: comentario | Opcional, máximo 240 caracteres; sin nombres/códigos de trabajador ni términos clínicos. |
| Evaluación Cliente: fecha | Válida y no futura. |
| Medición durante licencia total | Bloqueada para el periodo cubierto; no se guarda cambio parcial. |
| Rol activo | Debe pertenecer a los cuatro roles definidos. |

Los errores se comunican en español claro, sin caracteres dañados y sin exponer información clínica.

## 11. Fuera de alcance

- Autenticación, usuarios, contraseñas o permisos de servidor.
- Tramitación real ante COMPIN, C.C.A.F., ISAPRE o SUSESO.
- Diagnósticos, exámenes, tratamientos o antecedentes clínicos.
- Modificación del esquema base de `Entity`, `Document`, departamentos, asignaciones o metas.
- Evaluación de trabajadores individuales por parte del Cliente.
- Cambios en las reglas de periodos, indicadores, duplicados o asignaciones históricas ya documentadas.
