import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { RRHH_CONFIG } from '../../src/module-config.js';

const html = fs.readFileSync(fileURLToPath(new URL('../../index.html', import.meta.url)), 'utf8');

let dom;
let storage;
let licenseStorage;
let worker;
let department;
let assignment;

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
function click(id){
  requireEl(id).dispatchEvent(new dom.window.Event('click', { bubbles: true }));
}
function pad(value){ return String(value).padStart(2, '0'); }
function shiftPeriod(period, monthsAgo){
  const [year, month] = period.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1 - monthsAgo, 1));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}`;
}
function payload(period, resultado){
  return {
    entityId: worker.entity_id,
    period,
    indicador: 'Calidad de café',
    resultado: String(resultado),
    unidad: 'puntos',
    asignacionId: assignment.id_historial,
    turno: 'Mañana',
    meta: '10'
  };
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

  vi.resetModules();
  const configModule = await import('../../src/module-config.js');
  configModule.setActiveConfig(RRHH_CONFIG);
  storage = await import('../../src/storage.js');
  licenseStorage = await import('../../src/license-storage.js');
  const { boot } = await import('../../src/app.js');
  await boot(RRHH_CONFIG, { skipDemoSeed: true });

  department = storage.addDepartment({ nombre: 'Barra' });
  worker = storage.addEntity({
    name: 'Camila', surname: 'Rojas', code: 'EMP-001', cargo: 'Barista',
    fechaIngreso: '2026-01-01', estadoLaboral: 'Activo'
  });
  assignment = storage.addDepartmentAssignment({
    entity_id: worker.entity_id,
    id_departamento: department.id_departamento,
    fecha_inicio: '2026-01-01'
  });
});

afterEach(() => {
  dom.window.close();
});

describe('T031 - evolución de personal con licencia médica', () => {
  it('conserva las mediciones históricas y no las reemplaza por ceros', () => {
    const period = storage.currentPeriod();
    const oldPeriod = shiftPeriod(period, 2);
    const newerPeriod = shiftPeriod(period, 1);
    storage.addDocument(payload(oldPeriod, 85));
    storage.addDocument(payload(newerPeriod, 90));
    const bounds = storage.monthBounds(period);
    licenseStorage.saveLicenses([{
      id: 'l-evolution-total',
      entity_id: worker.entity_id,
      fechaInicio: bounds.startDate,
      fechaFin: bounds.endDate,
      tipoReposo: 'total',
      estado: 'autorizada'
    }]);
    const before = localStorage.getItem('erp_base_module:documents');

    click('nav-evolution');
    change('evolution-entity', worker.entity_id);
    change('evolution-indicator', 'Calidad de café');
    change('evolution-unit', 'puntos');

    const bodyText = requireEl('evolution-body').textContent;
    const rows = [...requireEl('evolution-body').querySelectorAll('tr')];
    expect(rows).toHaveLength(2);
    expect(bodyText).toContain(oldPeriod);
    expect(bodyText).toContain(newerPeriod);
    expect(bodyText).toContain('85');
    expect(bodyText).toContain('90');
    expect(bodyText).not.toContain('0 puntos');
    expect(requireEl('evolution-message').hidden).toBe(true);
    expect(localStorage.getItem('erp_base_module:documents')).toBe(before);

    const results = storage.loadDocuments().map(item => Number(item.resultado));
    expect(results).toEqual([85, 90]);
    expect(results).not.toContain(0);
  });
});
