import { describe, it, expect, beforeEach } from 'vitest';
import { setActiveConfig, RRHH_CONFIG } from '../../src/module-config.js';
import { saveLicenses } from '../../src/license-storage.js';
import {
  activeAuthorizedLeave, availabilityFor, firstAvailableWorker, isWorkerMeasurable, leaveOverlapsPeriod
} from '../../src/availability.js';

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
  clear: () => store.clear()
};

beforeEach(() => {
  store.clear();
  setActiveConfig(RRHH_CONFIG);
});

function pad(value){
  return String(value).padStart(2, '0');
}

function today(){
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function shiftDays(date, days){
  const [year, month, day] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

function worker(entityId, estadoLaboral = 'Activo'){
  return { entity_id: entityId, name: 'Trabajador', estadoLaboral };
}

function license(entityId, overrides = {}){
  return {
    id: `l-${entityId}`,
    entity_id: entityId,
    fechaInicio: shiftDays(today(), -1),
    fechaFin: shiftDays(today(), 1),
    tipoReposo: 'total',
    estado: 'autorizada',
    ...overrides
  };
}

describe('T005/T008 - disponibilidad derivada', () => {
  it('aplica la precedencia Inactivo > reposo total > reposo parcial > Disponible', () => {
    saveLicenses([license('EMP-003'), license('EMP-004', { tipoReposo: 'parcial' })]);

    expect(availabilityFor(worker('EMP-001'), today())).toEqual({
      estado: 'Disponible',
      licencia: null
    });
    expect(availabilityFor(worker('EMP-003'), today()).estado).toBe('No disponible — Licencia médica');
    expect(availabilityFor(worker('EMP-004'), today()).estado).toBe('Jornada reducida — Licencia médica');
    expect(availabilityFor(worker('EMP-002', 'Inactivo'), today()).estado).toBe('Inactivo');

    saveLicenses([license('EMP-002')]);
    expect(availabilityFor(worker('EMP-002', 'Inactivo'), today()).estado).toBe('Inactivo');
  });

  it('ignora licencias no autorizadas y respeta fechaFin null y licencias futuras', () => {
    for(const estado of ['pendiente', 'rechazada', 'finalizada']){
      saveLicenses([license('EMP-001', { estado })]);
      expect(availabilityFor(worker('EMP-001'), today()).estado).toBe('Disponible');
      expect(activeAuthorizedLeave('EMP-001', today())).toBeNull();
    }

    saveLicenses([license('EMP-001', { fechaFin: null })]);
    expect(availabilityFor(worker('EMP-001'), today()).estado).toBe('No disponible — Licencia médica');
    expect(activeAuthorizedLeave('EMP-001', today()).fechaFin).toBeNull();

    saveLicenses([license('EMP-001', { fechaInicio: shiftDays(today(), 2), fechaFin: null })]);
    expect(availabilityFor(worker('EMP-001'), today()).estado).toBe('Disponible');
  });

  it('detecta solapamientos por límites del mes AAAA-MM y vigencia abierta', () => {
    const licencia = { fechaInicio: '2026-05-20', fechaFin: '2026-06-05' };
    expect(leaveOverlapsPeriod(licencia, '2026-06')).toBe(true);
    expect(leaveOverlapsPeriod(licencia, '2026-05')).toBe(true);
    expect(leaveOverlapsPeriod(licencia, '2026-07')).toBe(false);
    expect(leaveOverlapsPeriod({ fechaInicio: '2026-05-20', fechaFin: null }, '2030-01')).toBe(true);
    expect(leaveOverlapsPeriod(licencia, 'Fecha inválida')).toBe(false);
  });

  it('preselecciona al primero disponible, admite reposo parcial y excluye reposo total', () => {
    const entities = [worker('EMP-001'), worker('EMP-002', 'Inactivo'), worker('EMP-003'), worker('EMP-004')];
    saveLicenses([license('EMP-003'), license('EMP-004', { tipoReposo: 'parcial' })]);

    expect(firstAvailableWorker(entities, today())).toBe('EMP-001');

    saveLicenses([
      license('EMP-001'),
      license('EMP-003'),
      license('EMP-004', { tipoReposo: 'parcial' })
    ]);
    expect(firstAvailableWorker(entities, today())).toBe('EMP-004');

    saveLicenses([license('EMP-001'), license('EMP-003'), license('EMP-004')]);
    expect(firstAvailableWorker(entities, today())).toBe('');
    expect(firstAvailableWorker(entities, [], today())).toBe('EMP-001');
  });

  it('solo permite medir trabajadores activos sin reposo total vigente', () => {
    expect(isWorkerMeasurable(worker('EMP-001'), today())).toBe(true);
    expect(isWorkerMeasurable(worker('EMP-001', 'Inactivo'), today())).toBe(false);

    saveLicenses([
      license('EMP-003'),
      license('EMP-004', { tipoReposo: 'parcial' })
    ]);
    expect(isWorkerMeasurable(worker('EMP-003'), today())).toBe(false);
    expect(isWorkerMeasurable(worker('EMP-004'), today())).toBe(true);
    expect(isWorkerMeasurable(worker('EMP-003'), today().slice(0, 7))).toBe(false);
  });
});
