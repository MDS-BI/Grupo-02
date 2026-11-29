import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { RRHH_CONFIG } from '../../src/module-config.js';

const html = fs.readFileSync(fileURLToPath(new URL('../../index.html', import.meta.url)), 'utf8');

const ROLE_HELP = {
  administrador: 'Gestiona personal, áreas de trabajo y metas; también puede consultar la atención.',
  supervisor: 'Mide y consulta solo el área y el turno que ha elegido.',
  barista: 'Consulta solo tu desempeño; no puedes modificar datos.',
  cliente: 'Evalúa la atención por área de trabajo; no ves datos de personal.'
};
const ROLE_LABELS = [
  'Administrador / Gerente de Cafetería',
  'Jefe de Turno / Supervisor',
  'Barista / Trabajador (Solo lectura)',
  'Cliente / Evaluación de atención'
];
const NEUTRAL = 'El cambio de rol es demostrativo, no solicita contraseña ni altera los datos';

let dom;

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
function topbarText(){
  return document.querySelector('header.topbar').textContent;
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
  const { boot } = await import('../../src/app.js');
  await boot(RRHH_CONFIG, { skipDemoSeed: true });
});

afterEach(() => {
  dom.window.close();
});

describe('T039 - ayuda compacta del rol activo', () => {
  it('mantiene exactamente una ayuda activa y cambia al instante con cada rol', () => {
    for(const role of Object.keys(ROLE_HELP)){
      change('role-select', role);

      const helps = [...document.querySelectorAll('#role-help')];
      expect(helps).toHaveLength(1);
      expect(helps[0].hidden).toBe(false);
      expect(helps[0].textContent.trim()).toBe(ROLE_HELP[role]);
      expect(topbarText()).toContain(ROLE_HELP[role]);
      for(const otherRole of Object.keys(ROLE_HELP).filter(item => item !== role)){
        expect(topbarText()).not.toContain(ROLE_HELP[otherRole]);
      }
    }
  });

  it('la ayuda junto al selector es neutral y no enumera roles ni privilegios', () => {
    const helper = requireEl('role-select').nextElementSibling;
    expect(helper.textContent).toContain(NEUTRAL);
    for(const text of Object.values(ROLE_HELP)){
      expect(helper.textContent).not.toContain(text);
    }
    for(const label of ROLE_LABELS){
      expect(helper.textContent).not.toContain(label);
    }
  });
});
