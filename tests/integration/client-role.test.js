import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { RRHH_CONFIG } from '../../src/module-config.js';

const html = fs.readFileSync(fileURLToPath(new URL('../../index.html', import.meta.url)), 'utf8');

const ROLE_KEY = 'erp_base_module:rol_activo';
const RATINGS_KEY = 'erp_base_module:evaluaciones_cliente';
const CLIENT_DENIED = 'Tu rol solo permite consultar y evaluar la atención por área de trabajo.';

let dom;
let storage;
let clientRatings;

function qs(id){ return document.getElementById(id); }
function requireEl(id){
  const el = qs(id);
  expect(el).not.toBeNull();
  return el;
}
function expectHidden(id){
  expect(requireEl(id).hidden).toBe(true);
}
function expectVisible(id){
  expect(requireEl(id).hidden).toBe(false);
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
function ratings(){
  return JSON.parse(localStorage.getItem(RATINGS_KEY) || '[]');
}
function options(id){
  return [...requireEl(id).options].map(option => ({ value: option.value, label: option.textContent.trim() }));
}
function hasOperationalData(){
  return ['erp_base_module:entities', 'erp_base_module:documents', 'erp_base_module:licencias_medicas']
    .some(key => (localStorage.getItem(key) || '').length > 0);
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
  clientRatings = await import('../../src/client-ratings.js');
  const { boot } = await import('../../src/app.js');
  await boot(RRHH_CONFIG, { skipDemoSeed: true });
});

afterEach(() => {
  dom.window.close();
});

describe('T022 - rol Cliente / Evaluación de atención', () => {
  it('ofrece cuatro roles y habilita solo la vista de atención al cliente', () => {
    expect(options('role-select').map(option => option.value)).toEqual([
      'administrador', 'supervisor', 'barista', 'cliente'
    ]);
    expect(options('role-select').find(option => option.value === 'cliente').label)
      .toBe('Cliente / Evaluación de atención');
    expect(JSON.parse(localStorage.getItem(ROLE_KEY) || '{}').rolActivo).toBe('administrador');

    selectRole('cliente');

    expectVisible('view-client');
    expectVisible('nav-client');
    expectVisible('action-open-client');
    expectHidden('view-documents');
    expectHidden('view-entities');
    expectHidden('view-assignments');
    expectHidden('view-departments');
    expectHidden('view-evolution');
    expect(JSON.parse(localStorage.getItem(ROLE_KEY) || '{}').rolActivo).toBe('cliente');
  });

  it('siembra Barra, Cocina y Salón y muestra el resumen sin datos de personal', () => {
    clientRatings.seedClientRatingsIfEmpty();
    selectRole('cliente');

    expect(options('client-department').map(option => option.value)).toEqual(['Barra', 'Cocina', 'Salón']);
    for(const department of ['Barra', 'Cocina', 'Salón']){
      expect(requireEl('client-summary').textContent).toContain(department);
      expect(requireEl('client-list').textContent).toContain(department);
    }
    expect(requireEl('client-summary').textContent).not.toMatch(/trabajador/i);
    expect(requireEl('client-summary').textContent).not.toContain('Camila Rojas');
    expect(requireEl('client-list').textContent).not.toContain('EMP-');
    expect(requireEl('view-client').textContent).not.toContain('LicenciaMedica');
    expect(requireEl('view-client').textContent).not.toContain('metas_consolidadas');
    expect(requireEl('view-client').textContent).not.toContain('Camila Rojas');
  });

  it('registra una evaluación anónima y confirma el guardado', () => {
    selectRole('cliente');
    expect(requireEl('client-score').value).toBe('1');
    expect(requireEl('client-date').value).toBe(today());

    change('client-department', 'Salón');
    change('client-score', '5');
    requireEl('client-comment').value = 'Muy buena atención en salón.';
    submit('client-form');

    const added = ratings().find(item => item.comentario === 'Muy buena atención en salón.');
    expect(added).toBeTruthy();
    expect(added).toMatchObject({ departamento: 'Salón', puntuacion: 5, origen: 'cliente' });
    expect(Object.prototype.hasOwnProperty.call(added, 'entity_id')).toBe(false);
    expect(requireEl('client-error').textContent).toMatch(/gracias|registrada|guardada/i);
    expect(requireEl('client-comment').value).toBe('');
    expect(requireEl('client-date').value).toBe(today());
    expect(requireEl('client-list').textContent).toContain('Muy buena atención en salón.');
  });

  it('fuerza la vista cliente ante intentos directos de abrir módulos operativos', () => {
    selectRole('cliente');
    const before = ratings().length;

    click('action-open-entities');
    click('action-new-entity');
    click('action-new-document');
    click('action-find');
    click('action-open-history');
    click('nav-entities');
    click('nav-documents');
    click('nav-assignments');
    click('nav-evolution');
    click('action-open-client');

    expect(JSON.parse(localStorage.getItem(ROLE_KEY) || '{}').rolActivo).toBe('cliente');
    expectVisible('view-client');
    expectHidden('view-documents');
    expectHidden('view-entities');
    expectHidden('view-assignments');
    expectHidden('view-evolution');
    expect(ratings().length).toBe(before);
    expect(requireEl('storage-error').textContent).toContain(CLIENT_DENIED);
    expect(requireEl('view-client').textContent).not.toMatch(/Productividad individual|Licencias médicas|Metas/);
  });

  it('impide que el cliente consulte productividad, licencias o metas aunque haya datos cargados', () => {
    storage.addDepartment({ nombre: 'Barra' });
    storage.addEntity({ name: 'Camila', surname: 'Rojas', code: 'EMP-001', cargo: 'Barista' });
    clientRatings.seedClientRatingsIfEmpty();
    selectRole('cliente');
    expect(hasOperationalData()).toBe(true);

    click('nav-history');
    click('nav-evolution');
    click('action-open-history');

    expectVisible('view-client');
    expectHidden('view-history');
    expectHidden('view-evolution');
    expect(requireEl('view-client').textContent).not.toContain('Camila Rojas');
    expect(requireEl('client-summary').textContent).not.toContain('EMP-001');
    expect(requireEl('storage-error').textContent).toContain(CLIENT_DENIED);
  });
});
