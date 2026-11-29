import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { RRHH_CONFIG } from '../../src/module-config.js';

const html = fs.readFileSync(fileURLToPath(new URL('../../index.html', import.meta.url)), 'utf8');

const LICENSE_KEY = 'erp_base_module:licencias_medicas';
const BLOCKED = 'El trabajador está con licencia médica de reposo total en este período; no se puede registrar una medición nueva.';

let dom;
let storage;
let licenseStorage;
let worker;
let department;
let assignment;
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
function click(id){
  requireEl(id).dispatchEvent(new dom.window.Event('click', { bubbles: true }));
}
function submit(id){
  requireEl(id).dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
}
function pad(value){ return String(value).padStart(2, '0'); }
function shiftPeriod(period, monthsAgo){
  const [year, month] = period.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1 - monthsAgo, 1));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}`;
}
function license(entityId, period, overrides = {}){
  licenseCounter += 1;
  const bounds = storage.monthBounds(period);
  return {
    id: `l-document-${licenseCounter}`,
    entity_id: entityId,
    fechaInicio: bounds.startDate,
    fechaFin: bounds.endDate,
    tipoReposo: 'total',
    estado: 'autorizada',
    ...overrides
  };
}
function saveLicenses(...items){
  licenseStorage.saveLicenses(items);
}
function documentCount(){
  return storage.loadDocuments().length;
}
function messages(){
  return `${qs('storage-error')?.textContent || ''} ${qs('view-documents')?.textContent || ''}`;
}
function setPeriodFields(period){
  const bounds = storage.monthBounds(period);
  requireEl('startDate').value = bounds.startDate;
  requireEl('endDate').value = bounds.endDate;
}
function payload(period, resultado = '8'){
  return {
    entityId: worker.entity_id,
    period,
    indicador: 'Calidad de café',
    resultado,
    unidad: 'puntos',
    asignacionId: assignment.id_historial,
    turno: 'Mañana',
    meta: '10'
  };
}
function fillMeasurement(period, resultado = '8'){
  click('nav-documents');
  change('document-entity', worker.entity_id);
  change('productivity-period', period);
  setPeriodFields(period);
  change('cf-asignacionId', assignment.id_historial);
  change('cf-turno', 'Mañana');
  requireEl('cf-indicador').value = 'Calidad de café';
  requireEl('cf-meta').value = '10';
  requireEl('cf-resultado').value = resultado;
  requireEl('cf-observaciones').value = 'Observación de prueba';
  requireEl('cf-oportunidadesMejora').value = 'Oportunidad de prueba';
  for(const field of [
    'evaluacionCalidad', 'evaluacionResponsabilidad',
    'evaluacionCumplimiento', 'evaluacionColaboracion'
  ]){
    requireEl(`cf-${field}`).value = '4';
  }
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
  expect(assignment).toBeTruthy();
  expect(localStorage.getItem(LICENSE_KEY)).toBeNull();
});

afterEach(() => {
  dom.window.close();
});

describe('T030 - licencias y registro de mediciones', () => {
  it('bloquea una medición nueva durante reposo total autorizado que solapa el período', () => {
    const period = storage.currentPeriod();
    saveLicenses(license(worker.entity_id, period));
    const before = documentCount();

    fillMeasurement(period);
    submit('document-form');

    expect(documentCount()).toBe(before);
    expect(messages()).toContain(BLOCKED);
    const check = storage.validateProductivityDocument(payload(period));
    expect(Object.values(check.errors)).toContain(BLOCKED);
  });

  it('permite medir jornada reducida y marca la opción con licencia parcial', () => {
    const period = storage.currentPeriod();
    saveLicenses(license(worker.entity_id, period, { tipoReposo: 'parcial' }));
    const before = documentCount();

    fillMeasurement(period);
    submit('document-form');

    expect(documentCount()).toBe(before + 1);
    expect(messages()).not.toContain(BLOCKED);
    const option = [...requireEl('document-entity').options].find(item => item.value === worker.entity_id);
    expect(option.textContent).toContain('Jornada reducida — Licencia médica');
  });

  it('no bloquea licencias futuras, pendientes, rechazadas ni finalizadas', () => {
    const period = storage.currentPeriod();
    const futurePeriod = shiftPeriod(period, -1);
    const scenarios = [
      license(worker.entity_id, futurePeriod),
      license(worker.entity_id, period, { estado: 'pendiente' }),
      license(worker.entity_id, period, { estado: 'rechazada' }),
      license(worker.entity_id, period, { estado: 'finalizada' })
    ];

    for(const item of scenarios){
      storage.saveDocuments([]);
      saveLicenses(item);
      fillMeasurement(period);
      submit('document-form');

      expect(documentCount()).toBe(1);
      expect(messages()).not.toContain(BLOCKED);
    }
  });

  it('bloquea una corrección que mueve el período a una licencia total sin alterar el historial', () => {
    const period = storage.currentPeriod();
    const previousPeriod = shiftPeriod(period, 1);
    const original = storage.addDocument(payload(previousPeriod, '7'));
    saveLicenses(license(worker.entity_id, period));
    const before = storage.loadDocuments().map(item => ({ ...item }));

    click('nav-documents');
    change('edit-document', original.id);
    change('productivity-period', period);
    setPeriodFields(period);
    change('cf-asignacionId', assignment.id_historial);
    submit('document-form');

    expect(messages()).toContain(BLOCKED);
    const stored = storage.loadDocuments();
    expect(stored).toEqual(before);
    expect(storage.getDocumentPeriod(stored[0])).toBe(previousPeriod);
    expect(Number(stored[0].resultado)).toBe(7);
  });
});
