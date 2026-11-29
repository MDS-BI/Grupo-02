import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { RRHH_CONFIG } from '../../src/module-config.js';

const html = fs.readFileSync(fileURLToPath(new URL('../../index.html', import.meta.url)), 'utf8');

const BASE_KEYS = [
  'erp_base_module:entities',
  'erp_base_module:historial_departamentos',
  'erp_base_module:documents',
  'erp_base_module:metas_consolidadas',
  'erp_base_module:metas_globales'
];
const LICENSE_KEY = 'erp_base_module:licencias_medicas';
const RATINGS_KEY = 'erp_base_module:evaluaciones_cliente';

let dom;
let licenseStorage;
let clientRatings;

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
function selectRole(role){ change('role-select', role); }
function firstValue(id){
  return [...requireEl(id).options].map(option => option.value).find(Boolean) || '';
}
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
function snapshot(){
  return Object.fromEntries(BASE_KEYS.map(key => [key, localStorage.getItem(key)]));
}
function size(key){
  return JSON.parse(localStorage.getItem(key) || '[]').length;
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
  licenseStorage = await import('../../src/license-storage.js');
  clientRatings = await import('../../src/client-ratings.js');
  const { boot } = await import('../../src/app.js');
  await boot(RRHH_CONFIG, { skipDemoSeed: false });
  licenseStorage.seedFeatureLicensesIfEmpty();
  clientRatings.seedClientRatingsIfEmpty();
});

afterEach(() => {
  dom.window.close();
});

describe('T045 - continuidad de los datos base', () => {
  it('no reescribe personal, asignaciones, evaluaciones ni metas al usar las nuevas funciones', () => {
    const before = snapshot();

    selectRole('supervisor');
    change('role-area', firstValue('role-area'));
    change('role-turn', firstValue('role-turn'));
    expect(snapshot()).toEqual(before);

    selectRole('barista');
    change('role-worker', firstValue('role-worker'));
    expect(snapshot()).toEqual(before);

    selectRole('cliente');
    expect(snapshot()).toEqual(before);
    expect(requireEl('client-summary')).toBeTruthy();

    selectRole('administrador');
    const licensesBefore = size(LICENSE_KEY);
    click('nav-entities');
    change('license-entity', firstValue('license-entity'));
    change('license-start', shiftDays(today(), -2));
    change('license-end', shiftDays(today(), 2));
    change('license-type', 'parcial');
    change('license-status', 'autorizada');
    submit('license-form');
    expect(size(LICENSE_KEY)).toBe(licensesBefore + 1);
    expect(snapshot()).toEqual(before);

    selectRole('cliente');
    const ratingsBefore = size(RATINGS_KEY);
    change('client-department', 'Salón');
    change('client-score', '4');
    requireEl('client-comment').value = 'Atención continua y amable.';
    submit('client-form');
    expect(size(RATINGS_KEY)).toBe(ratingsBefore + 1);
    expect(snapshot()).toEqual(before);

    selectRole('administrador');
    expect(snapshot()).toEqual(before);
    expect(BASE_KEYS.every(key => localStorage.getItem(key) !== null)).toBe(true);
  });
});
