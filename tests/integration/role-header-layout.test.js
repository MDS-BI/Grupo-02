import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { RRHH_CONFIG } from '../../src/module-config.js';
import { ROLE_HELP, HELP_TEXT } from '../../src/components/help-text.js';

const html = fs.readFileSync(fileURLToPath(new URL('../../index.html', import.meta.url)), 'utf8');
const css = fs.readFileSync(fileURLToPath(new URL('../../src/styles.css', import.meta.url)), 'utf8');

let dom;

function qs(id){ return document.getElementById(id); }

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
  const { boot } = await import('../../src/app.js');
  await boot(RRHH_CONFIG, { skipDemoSeed: true });
});

afterEach(() => {
  dom.window.close();
});

describe('Distribución del encabezado de selección de rol', () => {
  it('mantiene el encabezado rectangular a ancho completo con los selectores en una fila', () => {
    const controls = qs('role-controls');
    expect(controls).not.toBeNull();
    expect(controls.querySelector('.role-fields')).not.toBeNull();
    expect(css).toMatch(/\.role-controls\s*\{[^}]*width:\s*100%/);
    expect(css).toMatch(/\.role-controls\s*\{[^}]*border-radius:\s*12px/);
    expect(css).toMatch(/\.role-fields\s*\{[^}]*flex-wrap:\s*nowrap/);
    expect(css).toMatch(/\.topbar\s*\{[^}]*flex-wrap:\s*wrap/);
  });

  it('muestra una sola ayuda activa y conserva la guía completa en un desplegable fuera de la barra', () => {
    const toggle = qs('role-guide-toggle');
    const panel = qs('role-guide-panel');
    const header = document.querySelector('header.topbar');

    expect(toggle).not.toBeNull();
    expect(toggle.textContent).toContain('? Ver guía de roles');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(panel).not.toBeNull();
    expect(panel.hidden).toBe(true);
    expect(header.contains(panel)).toBe(false);

    const guideText = panel.textContent;
    for(const text of Object.values(ROLE_HELP)) expect(guideText).toContain(text);
    for(const key of ['role-select', 'role-area', 'role-turn', 'role-worker']) expect(guideText).toContain(HELP_TEXT[key]);

    for(const role of Object.keys(ROLE_HELP).filter(item => item !== 'administrador')){
      expect(header.textContent).not.toContain(ROLE_HELP[role]);
    }
    expect(header.textContent).toContain(ROLE_HELP.administrador);
  });

  it('abre y cierra la guía sin alterar el rol activo', () => {
    const toggle = qs('role-guide-toggle');
    const panel = qs('role-guide-panel');

    toggle.click();
    expect(panel.hidden).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    toggle.click();
    expect(panel.hidden).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(qs('role-select').value).toBe('administrador');
  });
});
