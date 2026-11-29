import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { RRHH_CONFIG } from '../../src/module-config.js';

const html = fs.readFileSync(fileURLToPath(new URL('../../index.html', import.meta.url)), 'utf8');

const LICENSE_KEY = 'erp_base_module:licencias_medicas';
const DENIED = 'Tu rol no permite gestionar licencias médicas';
const TOTAL_BADGE = 'No disponible — Licencia médica';
const PARTIAL_BADGE = 'Jornada reducida — Licencia médica';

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
function expectHidden(id){
  expect(requireEl(id).hidden).toBe(true);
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
function licenses(){
  return JSON.parse(localStorage.getItem(LICENSE_KEY) || '[]');
}
function license(overrides = {}){
  licenseCounter += 1;
  return {
    id: `l-visibility-${licenseCounter}`,
    entity_id: worker.entity_id,
    fechaInicio: shiftDays(today(), -2),
    fechaFin: shiftDays(today(), 2),
    tipoReposo: 'total',
    estado: 'autorizada',
    ...overrides
  };
}
function fillLicenseForm(overrides = {}){
  const values = {
    entity: worker.entity_id,
    start: shiftDays(today(), -2),
    end: shiftDays(today(), 2),
    type: 'total',
    status: 'autorizada',
    ...overrides
  };
  click('nav-entities');
  change('license-entity', values.entity);
  change('license-start', values.start);
  change('license-end', values.end);
  change('license-type', values.type);
  change('license-status', values.status);
}
function errorText(){
  return `${qs('license-error')?.textContent || ''} ${qs('storage-error')?.textContent || ''}`;
}
function seedWorker(){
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
  seedWorker();
});

afterEach(() => {
  dom.window.close();
});

describe('T029 - licencias médicas visibles para roles operativos', () => {
  it('muestra solo campos operativos en el formulario de licencias', () => {
    click('nav-entities');
    const form = requireEl('license-form');
    const visibleControls = [...form.querySelectorAll('input, select, textarea')]
      .map(control => control.id)
      .sort();

    expect(visibleControls).toEqual([
      'license-end', 'license-entity', 'license-start', 'license-status', 'license-type'
    ]);
    expect(form.querySelector('textarea')).toBeNull();
    expect(form.querySelector('button[data-action="delete"], #delete-license')).toBeNull();
    expect(form.textContent).not.toMatch(/diagnóstico|enfermedad|examen|tratamiento|antecedente|observaciones clínicas/i);
  });

  it('valida rango de fechas, tipo y estado en español', () => {
    fillLicenseForm({ end: shiftDays(today(), -3) });
    submit('license-form');
    expect(errorText()).toContain('anterior');
    expect(licenses()).toHaveLength(0);

    fillLicenseForm({ type: '', status: '' });
    submit('license-form');
    expect(errorText()).toMatch(/reposo|estado/i);
    expect(licenses()).toHaveLength(0);
  });

  it('guarda la licencia y la lista con nombre, fechas, tipo y estado', () => {
    fillLicenseForm();
    submit('license-form');

    expect(licenses()).toHaveLength(1);
    expect(licenses()[0]).toMatchObject({
      entity_id: worker.entity_id,
      fechaInicio: shiftDays(today(), -2),
      fechaFin: shiftDays(today(), 2),
      tipoReposo: 'total',
      estado: 'autorizada'
    });
    expect(requireEl('license-list').textContent).toContain('Camila Rojas');
    expect(requireEl('license-list').textContent).toContain(shiftDays(today(), -2));
    expect(requireEl('license-list').textContent).toContain(TOTAL_BADGE);
    expect(requireEl('license-empty').hidden).toBe(true);
  });

  it('muestra el mismo badge en Personal, Asignaciones y Panel', () => {
    licenseStorage.saveLicenses([license()]);

    click('nav-entities');
    expect(requireEl('view-entities').textContent).toContain(TOTAL_BADGE);

    click('nav-assignments');
    expect(requireEl('view-assignments').textContent).toContain(TOTAL_BADGE);
    const filterOption = [...requireEl('assignment-entity-filter').options]
      .find(option => option.value === worker.entity_id);
    expect(filterOption.textContent).toContain(TOTAL_BADGE);

    click('nav-dashboard');
    expect(requireEl('dashboard-availability').textContent).toMatch(/1\s+licencia/i);
    expect(requireEl('dashboard-availability').textContent).toContain(TOTAL_BADGE);
  });

  it('niega la gestión de licencias a Barista, Supervisor y Cliente', () => {
    for(const role of ['barista', 'supervisor', 'cliente']){
      selectRole(role);
      expectHidden('license-form');
      submit('license-form');
      expect(errorText()).toContain(DENIED);
      expect(licenses()).toHaveLength(0);
    }
  });

  it('mantiene visibles licencias parciales y finalizadas sin mostrar datos clínicos', () => {
    licenseStorage.saveLicenses([
      license({ id: 'l-partial', tipoReposo: 'parcial' }),
      license({ id: 'l-finished', estado: 'finalizada' })
    ]);

    click('nav-entities');

    expect(requireEl('license-list').textContent).toContain(PARTIAL_BADGE);
    expect(requireEl('license-list').textContent).not.toMatch(/diagnóstico|enfermedad|examen|tratamiento|antecedente/i);
    expect(requireEl('license-list').textContent).not.toContain('Camila Rojas, 38 años');
  });
});
