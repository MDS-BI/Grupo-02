# Contrato de persistencia y datos simulados — Feature `004-roles-cliente-licencias-ui`

**Feature**: `specs/004-roles-cliente-licencias-ui/spec.md`  
**Rama**: `006-roles-cliente-licencias-ui`  
**Fecha**: 2026-11-29  
**Alcance**: claves de `localStorage`, formas de los registros, validaciones y precarga. No expone API HTTP.

## 1. Claves de `localStorage`

| Clave | Uso | Cambio en esta feature |
|---|---|---|
| `erp_base_module:entities` | Trabajadores | Sin cambio de esquema. |
| `erp_base_module:documents` | Mediciones | Sin cambio de esquema; sigue exigiendo trabajador. |
| `erp_base_module:departamentos` | Áreas de trabajo | Sin cambio; solo Barra, Cocina, Salón. |
| `erp_base_module:historial_departamentos` | Asignaciones históricas | Sin cambio de esquema. |
| `erp_base_module:metas_consolidadas` | Cálculo interno | Sin cambio; permanece oculta. |
| `erp_base_module:metas_globales` | Metas de ventas | Sin cambio de esquema. |
| `erp_base_module:rol_activo` | Estado demostrativo | Mismo esquema; `rolActivo` acepta `cliente`. |
| `erp_base_module:licencias_medicas` | **Nueva**: Licencias Médicas US7 | Arreglo de `LicenciaMedica`. |
| `erp_base_module:evaluaciones_cliente` | **Nueva**: evaluaciones anónimas por área | Arreglo de `EvaluacionCliente`. |

La preferencia `erp_dashboard_department` existente no se lee ni se escribe desde los módulos nuevos. Las dos claves nuevas son aditivas: no se migran ni se reescriben las claves existentes.

## 2. Forma de los registros nuevos

### 2.1. `LicenciaMedica`

```json
{
  "id": "l-<generado>",
  "entity_id": "<Entity.entity_id>",
  "fechaInicio": "2026-11-27",
  "fechaFin": "2026-12-04",
  "tipoReposo": "total",
  "estado": "autorizada",
  "createdAt": "...",
  "updatedAt": "..."
}
```

| Campo | Regla |
|---|---|
| `id` | Único e inmutable. |
| `entity_id` | Debe referenciar un trabajador existente. |
| `fechaInicio` | `AAAA-MM-DD` válida, obligatoria. |
| `fechaFin` | `AAAA-MM-DD` válida, opcional; `null` = vigencia abierta; no anterior al inicio. |
| `tipoReposo` | `total` o `parcial`. |
| `estado` | `pendiente`, `autorizada`, `rechazada` o `finalizada`. |
| Otros campos | Prohibidos. No existe campo de observaciones ni de información clínica. |

### 2.2. `EvaluacionCliente`

```json
{
  "id": "c-<generado>",
  "departamento": "Barra",
  "puntuacion": 5,
  "comentario": "Atención rápida y amable.",
  "fecha": "2026-11-29",
  "origen": "demo",
  "createdAt": "...",
  "updatedAt": "..."
}
```

| Campo | Regla |
|---|---|
| `id` | Único e inmutable. |
| `departamento` | Uno de `Barra`, `Cocina`, `Salón`. |
| `puntuacion` | Entero de `1` a `5`. |
| `comentario` | Opcional, máximo 240 caracteres; sin nombres/códigos de trabajador ni términos clínicos. |
| `fecha` | `AAAA-MM-DD` válida y no futura. |
| `origen` | `demo` o `cliente`. |
| `entity_id` | No existe; la evaluación es anónima. |

## 3. Contrato de operaciones

| Operación | Firma propuesta | Comportamiento |
|---|---|---|
| Leer licencias | `loadLicenses(): LicenciaMedica[]` | Devuelve `[]` si la clave no existe, está vacía o no es arreglo; reutiliza el manejo de errores de `readCollection()`. |
| Guardar licencias | `saveLicenses(list): void` | Serializa el arreglo completo; lanza `StorageError` si falla. |
| Validar licencia | `validateLicense(payload, entities): string[]` | Devuelve errores en español; vacío significa válida. |
| Registrar licencia | `addLicense(payload): LicenciaMedica` | Valida, comprueba permiso `license:write`, genera `id` y fechas de auditoría, guarda y devuelve el registro. |
| Corregir licencia | `updateLicense(id, payload): LicenciaMedica` | Mantiene `id` y `createdAt`; actualiza `updatedAt`. No permitida si `estado === 'finalizada'`. |
| Cambiar estado | `changeLicenseStatus(id, estado): LicenciaMedica` | Aplica las transiciones del modelo de datos; conserva fechas e `id`. |
| Leer evaluaciones | `loadClientRatings(): EvaluacionCliente[]` | Misma semántica de lectura segura que licencias. |
| Guardar evaluaciones | `saveClientRatings(list): void` | Serializa el arreglo completo. |
| Validar evaluación | `validateClientRating(payload): string[]` | Devuelve errores en español; vacío significa válida. |
| Registrar evaluación | `addClientRating(payload): EvaluacionCliente` | Valida, comprueba `client:rate`, fija `origen: 'cliente'` y guarda. |
| Semilla de esta feature | `seedFeatureDemoDataIfEmpty(): void` | Siembra licencias y evaluaciones solo si sus claves están vacías; no sobrescribe nada. |
| Limpieza | `clearAll(): void` | Conserva su comportamiento para las seis claves base y ahora también vacía las dos claves nuevas. Solo se invoca desde recarga forzada confirmada. |

**Regla de fallo de almacenamiento**: si una escritura falla, se informa al usuario y no se muestra confirmación de éxito. No se realizan escrituras parciales desde formularios inválidos.

## 4. Contrato de precarga

| Función | Condición | Efecto |
|---|---|---|
| `needsCoreDemoSeed()` | Las seis colecciones base están vacías | Mantiene la comprobación actual de `src/storage.js:1136-1145`. No incluye las claves nuevas. |
| `seedDemoDataIfEmpty()` | `needsCoreDemoSeed() === true` | Ejecuta la precarga base antes de renderizar, como hoy. |
| `seedFeatureDemoDataIfEmpty()` | Siempre, después de la precarga base | Siembra evaluaciones Cliente si su clave está vacía; siembra licencias si su clave está vacía y hay trabajadores. |
| `loadDemoData({ force: true })` | Confirmación explícita del usuario | Llama a `clearAll()` (ahora con ocho claves), regenera dataset base y luego ejecuta `seedFeatureDemoDataIfEmpty()`. |

**Postcondiciones de la precarga nueva**: 2 licencias ficticias y 6 evaluaciones Cliente ficticias. El primer trabajador de la semilla base sigue disponible y con dos mediciones para permitir la preselección inmediata.

**Invariante de idempotencia**: abrir la aplicación 10 veces sin recarga manual deja exactamente el mismo número de registros en las nueve claves `erp_base_module:*`. Las evaluaciones `origen: 'cliente'` registradas por el usuario nunca se sobrescriben.

## 5. Validaciones específicas

### 5.1. Licencias

1. El trabajador existe.
2. `fechaInicio` válida; `fechaFin` vacía, `null` o válida y no anterior al inicio.
3. `tipoReposo` y `estado` pertenecen a sus enum.
4. Se rechazan claves no permitidas y cualquier texto con términos clínicos explícitos: diagnóstico, enfermedad, examen, tratamiento, antecedente.
5. El solapamiento de licencias del mismo trabajador se permite con advertencia; la disponibilidad resultante es única, no acumulativa.
6. Solo `administrador` puede registrar, corregir o cambiar estado. `cliente`, `barista` y `supervisor` reciben «Tu rol no permite gestionar licencias médicas».

### 5.2. Evaluaciones del Cliente

1. `departamento` ∈ {Barra, Cocina, Salón}.
2. `puntuacion` entero de 1 a 5.
3. `fecha` válida y no futura.
4. `comentario` opcional, máximo 240 caracteres; se rechazan códigos `EMP-`, nombres de trabajadores de la semilla y términos clínicos.
5. Solo `cliente` puede registrar; el administrador solo consulta el resumen agregado.
6. No se vincula a `entity_id` ni entra en `metas_consolidadas`.

### 5.3. Medición y licencia

`validateProductivityDocument()` añade una comprobación: si el trabajador tiene licencia autorizada de reposo total que cubre el período de la medición, se bloquea el guardado con el mensaje del contrato de roles. El reposo parcial no bloquea; solo muestra la advertencia de jornada reducida.

## 6. Trazabilidad

| Requisitos | Contrato |
|---|---|
| FR-008, FR-011, FR-014 | §1, §2 y §5 |
| FR-015 | §5.3 |
| FR-022 | §4 |
| SC-003, SC-004, SC-005, SC-006 | §2, §4 y §5 |
