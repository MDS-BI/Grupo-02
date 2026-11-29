import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { RRHH_CONFIG } from '../../src/module-config.js';

const html = fs.readFileSync(fileURLToPath(new URL('../../index.html', import.meta.url)), 'utf8');

const ROLE_KEY = 'erp_base_module:rol_activo';
const NO_AVAILABLE = 'No hay personal disponible para mostrar. Revisa licencias vigentes o estado laboral.';
const NO_MEASUREMENTS = 'Este trabajador no tiene evaluaciones registradas todavía.';
const PARTIAL = 'Jornada reducida — Licencia médica';

let dom;
let storage;
let licenseStorage;
let licenseCounter;

function qs(id){ return document.getElementById(id); }
function requireEl(id){
  const el = qs(id);
  expect(el).not.toBeNull();
  return el;
}
function change(id, value){
  const el = requireEl(id);
  el.value = value;
  el.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
}
function selectRole(role){ change('role-select', role); }
function pad(value){ return String(value).padStart(2, '0'); }
function today(){
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
function shiftDays(date, days){
  const [year, month, day] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}
function license(entityId, overrides = {}){
  licenseCounter += 1;
  return {
    id: `l-preselection-${licenseCounter}`,
    entity_id: entityId,
    fechaInicio: shiftDays(today(), -1),
    fechaFin: shiftDays(today(), 1),
    tipoReposo: 'total',
    estado: 'autorizada',
    ...overrides
  };
}
function storedRole(){
  return JSON.parse(localStorage.getItem(ROLE_KEY) || '{}');
}
function dashboardText(){
  return requireEl('view-dashboard').textContent;
}
function seedWorkers({ withDocuments = true } = {}){
  const barra = storage.addDepartment({ nombre: 'Barra' });
  const ana = storage.addEntity({
    name: 'Ana', surname: 'Torres', code: 'EMP-001', cargo: 'Barista',
    fechaIngreso: '2026-01-01', estadoLaboral: 'Activo'
  });
  const bruno = storage.addEntity({
    name: 'Bruno', surname: 'Ruiz', code: 'EMP-002', cargo: 'Cocinero',
    fechaIngreso: '2026-01-01', estadoLaboral: 'Activo'
  });
  const ines = storage.addEntity({
    name: 'Inés', surname: 'López', code: 'EMP-003', cargo: 'Mesero',
    fechaIngreso: '2026-01-01', estadoLaboral: 'Inactivo'
  });
  const lucia = storage.addEntity({
    name: 'Lucía', surname: 'Soto', code: 'EMP-004', cargo: 'Encargado',
    fechaIngreso: '2026-01-01', estadoLaboral: 'Activo'
  });
  [ana, bruno, ines, lucia].forEach(worker => storage.addDepartmentAssignment({
    entity_id: worker.entity_id,
    id_departamento: barra.id_departamento,
    fecha_inicio: '2026-01-01'
  }));
  if(withDocuments){
    storage.addDocument({
      entityId: ana.entity_id, period: '2026-03', indicador: 'Calidad de café',
      resultado: '8', unidad: 'puntos', asignacionId: storage.loadDepartmentHistory()[0].id_historial,
      turno: 'Mañana', meta: '10'
    });
  }
  return { barra, ana, bruno, ines, lucia };
}

beforeEach(async () => {
  dom = new JSDOM(html, { url: 'http://localhost/' });
  const w = dom.window;
  globalThis.window = w;
  globalThis.document = w.document;
  globalThis.localStorage = w.localStorage;
  globalThis.alert = vi.fn();
  globalThis.confirm = vi.fn(() => true);
  w.scrollTo = vi.fn();
  w.localStorage.clear();
  licenseCounter = 0;

  vi.resetModules();
  const configModule = await import('../../src/module-config.js');
  configModule.setActiveConfig(RRHH_CONFIG);
  storage = await import('../../src/storage.js');
  licenseStorage = await import('../../src/license-storage.js');
  const { boot } = await import('../../src/app.js');
  await boot(RRHH_CONFIG, { skipDemoSeed: true });
});

afterEach(() => {
  dom.window.close();
});

describe('T016 - preselección del trabajador del Barista', () => {
  it('elige al primero disponible y omite inactivos y reposo total autorizado', () => {
    const { ana, bruno, ines, lucia } = seedWorkers();
    licenseStorage.saveLicenses([
      license(ana.entity_id, { tipoReposo: 'total' }),
      license(bruno.entity_id, { tipoReposo: 'total' })
    ]);

    selectRole('barista');

    expect(storedRole().rolActivo).toBe('barista');
    expect(requireEl('role-worker').value).toBe(lucia.entity_id);
    expect(storedRole().baristaEntityId).toBe(lucia.entity_id);
    expect(ines.estadoLaboral).toBe('Inactivo');
  });

  it('conserva una elección manual válida al salir y volver al rol Barista', () => {
    const { lucia } = seedWorkers();
    selectRole('barista');
    change('role-worker', lucia.entity_id);
    expect(storedRole().baristaEntityId).toBe(lucia.entity_id);

    selectRole('supervisor');
    change('role-area', 'Barra');
    change('role-turn', 'Mañana');
    selectRole('barista');

    expect(requireEl('role-worker').value).toBe(lucia.entity_id);
    expect(storedRole().baristaEntityId).toBe(lucia.entity_id);
  });

  it('permite preseleccionar jornada reducida y muestra el badge en el panel', () => {
    const { ana, bruno } = seedWorkers();
    licenseStorage.saveLicenses([
      license(ana.entity_id, { tipoReposo: 'total' }),
      license(bruno.entity_id, { tipoReposo: 'parcial' })
    ]);

    selectRole('barista');

    expect(requireEl('role-worker').value).toBe(bruno.entity_id);
    const option = [...requireEl('role-worker').options].find(item => item.value === bruno.entity_id);
    expect(option.textContent).toContain(PARTIAL);
    expect(requireEl('dashboard-availability').textContent).toContain(PARTIAL);
    expect(requireEl('role-scope').textContent).toContain('Solo Bruno Ruiz');
  });

  it('muestra el estado vacío explicativo cuando el trabajador no tiene mediciones', () => {
    seedWorkers({ withDocuments: false });

    selectRole('barista');

    expect(requireEl('role-worker').value).toBeTruthy();
    expect(dashboardText()).toContain(NO_MEASUREMENTS);
    expect(requireEl('dashboard-activity').textContent).not.toContain('Calidad de café');
  });

  it('no preselecciona a nadie y explica la ausencia de personal disponible', () => {
    const { ana, bruno, lucia } = seedWorkers({ withDocuments: false });
    licenseStorage.saveLicenses([
      license(ana.entity_id),
      license(bruno.entity_id),
      license(lucia.entity_id)
    ]);

    selectRole('barista');

    expect(requireEl('role-worker').value).toBe('');
    expect(storedRole().baristaEntityId).toBe('');
    expect(dashboardText()).toContain(NO_AVAILABLE);
  });
});
