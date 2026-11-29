# Inicio rápido — Feature `004-roles-cliente-licencias-ui`

## Requisitos

- Node.js y npm instalados.
- Navegador local para ejecutar la interfaz.
- Uso exclusivo de datos ficticios.
- Rama Git: `006-roles-cliente-licencias-ui`.

## Ejecutar

```bash
npm install
npm run dev
```

Abre `http://localhost:5173`.

```bash
npm test -- --run
npm run build
```

No hay credenciales ni backend: el selector de rol es demostrativo. Las reglas completas están en `data-model.md`, `research.md` y `contracts/*.md`; este archivo solo describe cómo verificarlas.

## Datos iniciales

Con `localStorage` vacío, la aplicación debe precargar:

| Colección | Cantidad |
|---|---|
| Trabajadores | 6 |
| Áreas de trabajo | 3: `Barra`, `Cocina`, `Salón` |
| Asignaciones | 6 |
| Mediciones | 12 en dos períodos |
| Licencias Médicas | 2 ficticias |
| Evaluaciones del Cliente | 6 ficticias |

**Resultado esperado:** abrir y recargar 10 veces no duplica registros. El primer trabajador de la semilla sigue disponible y con dos mediciones.

## Flujo 1 — Licencias Médicas US7

1. Con rol **Administrador / Gerente de Cafetería**, abre **Personal**.
2. En la tarjeta «Licencias médicas (US7)», completa `#license-entity`, `#license-start`, `#license-end`, `#license-type` y `#license-status`.
3. Registra una licencia `parcial` `autorizada` y otra `total` `autorizada`; luego corrige la primera a `finalizada`.
4. Revisa `#license-list` y el resumen de `#dashboard-availability`.

**Resultado esperado:**

- Las licencias aparecen con trabajador, fechas, tipo y estado; no hay campos clínicos.
- El estado `finalizada` no altera la disponibilidad.
- Personal, Asignaciones y Panel muestran la misma etiqueta para el mismo trabajador y fecha (SC-005).
- Las asignaciones y mediciones históricas siguen intactas.

## Flujo 2 — Reposo total y medición

1. Registra una licencia `total` `autorizada` que cubra el período `AAAA-MM` de una medición nueva.
2. Abre **Evaluaciones** e intenta registrar una medición para ese trabajador en ese período.
3. Repite con una licencia `parcial`.

**Resultado esperado:**

- Reposo total: bloqueo con «El trabajador está con licencia médica de reposo total en este período; no se puede registrar una medición nueva.» No se guarda nada parcial.
- Reposo parcial: se permite registrar; aparece «Jornada reducida — Licencia médica» y la meta esperada no se altera automáticamente.
- Una licencia futura, pendiente, rechazada o finalizada no bloquea.

## Flujo 3 — Barista y preselección

1. Cambia el rol a **Barista / Trabajador (Solo lectura)**.
2. Comprueba el valor preseleccionado en `#role-worker` y el badge de `#dashboard-availability`.
3. Abre **Mis evaluaciones**, **Mi desempeño** y **Mi evolución**.
4. Intenta abrir **Personal**, **Áreas de trabajo** o una acción rápida de gestión.
5. Elige manualmente un trabajador disponible, recarga la página y verifica que se conserva.

**Resultado esperado:**

- El trabajador preseleccionado está `Activo` y no tiene reposo total vigente; nadie con «No disponible — Licencia médica» queda preseleccionado (SC-001).
- La elección manual válida no se sobrescribe en cada render.
- Solo hay cuatro entradas visibles en el menú; las acciones de gestión están ocultas y bloqueadas (SC-002, SC-007).
- Si no hay trabajador disponible, se muestra «No hay personal disponible para mostrar. Revisa licencias vigentes o estado laboral.»

## Flujo 4 — Supervisor sin regresión

1. Cambia a **Jefe de Turno / Supervisor**.
2. Selecciona `Barra` y `Mañana`.
3. Registra una medición permitida y una fuera de alcance.
4. Intenta usar gestión de personal, áreas, asignaciones, licencias o metas globales.

**Resultado esperado:** se conserva el alcance de la feature 003; las acciones de licencias y gestión se bloquean y no se modifica ningún dato.

## Flujo 5 — Cliente

1. Cambia el rol a **Cliente / Evaluación de atención**.
2. Selecciona `Barra`, puntuación `5`, escribe un comentario ficticio y guarda.
3. Repite para `Cocina` y `Salón` con puntuaciones distintas.
4. Busca enlaces, nombres o códigos de trabajadores dentro de la vista.
5. Intenta ejecutar `client:rate` desde otro rol.

**Resultado esperado:**

- Solo se ve **Atención al cliente**; `#view-client` es la única vista visible (SC-008).
- El resumen muestra promedio, total y barras por área; no muestra personal, licencias ni metas.
- El comentario no contiene `EMP-`, nombres de la semilla ni términos clínicos.
- Puntuaciones `0`, `6`, decimales o fechas futuras se rechazan.
- Otros roles no pueden registrar evaluaciones del Cliente.

## Flujo 6 — Ayuda del encabezado

1. Recorre los cuatro roles y observa `#role-scope` y `#role-help`.
2. Mide visualmente el encabezado con la ventana estrecha.
3. Lee la ayuda de `#role-select`.

**Resultado esperado:**

- `#role-help` contiene solo el texto del rol activo; los textos de los otros roles no aparecen en la barra.
- `#role-scope` incluye la etiqueta del rol y su alcance; para Cliente termina con «Solo atención al cliente».
- La ayuda del selector dice que el cambio es demostrativo y no enumera los roles.
- No hay recortes ni superposición de los selectores (SC-009).

## Flujo 7 — Persistencia y recarga manual

1. Registra una licencia y una evaluación del Cliente.
2. Recarga la página y comprueba que siguen presentes.
3. Como administrador, usa **Cargar datos de demostración** y confirma.

**Resultado esperado:**

- Las evaluaciones `origen: 'cliente'` no se sobrescriben con recargas normales.
- La recarga forzada vacía también `erp_base_module:licencias_medicas` y `erp_base_module:evaluaciones_cliente`, y vuelve a sembrar 2 y 6 registros respectivamente.
- Si falla una escritura, se informa al usuario y no aparece confirmación de éxito.

## Pruebas automatizadas sugeridas

Los contratos y datos nuevos deben cubrirse al menos con:

- `tests/unit/roles.test.js`: cuatro roles, matriz, `client:rate` y `ROLE_HELP`.
- `tests/unit/storage-seed.test.js`: claves nuevas, idempotencia de semillas y preservación de datos.
- `tests/unit/availability.test.js`, `tests/unit/license-storage.test.js` y `tests/unit/client-ratings.test.js`: disponibilidad derivada, validación de licencias y evaluaciones.
- `tests/integration/role-access.test.js`, `tests/integration/cafe-role-ui.test.js` y `tests/integration/relabeling.test.js`: cuatro roles, ayudas y navegación.
- `tests/integration/client-role.test.js`, `tests/integration/license-visibility.test.js` y `tests/integration/barista-preselection.test.js`: vista Cliente, badges y preselección.
- `tests/integration/document-license.test.js`: bloqueo por reposo total y permanencia en parcial.
- `tests/integration/evolution.test.js` y `tests/integration/continuity.test.js`: mediciones históricas y continuidad de claves base.

Ejecuta al final:

```bash
npm test -- --run
npm run build
```

La verificación de aceptación completa está en `spec.md` §10 (SC-001 a SC-009); la correspondencia requisito-contrato está al final de cada archivo en `contracts/`.
