import { describe, it, expect, beforeEach } from 'vitest';
import { setActiveConfig, RRHH_CONFIG } from '../../src/module-config.js';
import { addEntity, loadEntities, seedDemoDataIfEmpty, StorageError } from '../../src/storage.js';
import { saveRoleState, ROLES } from '../../src/roles.js';
import {
  loadLicenses, saveLicenses, validateLicense, addLicense, updateLicense, changeLicenseStatus,
  seedFeatureLicensesIfEmpty
} from '../../src/license-storage.js';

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
  saveRoleState({ rolActivo: ROLES.ADMINISTRADOR });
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

function worker(){
  return addEntity({
    name: 'Camila', surname: 'Rojas', code: 'EMP-001', cargo: 'Barista',
    fechaIngreso: '2026-01-01', estadoLaboral: 'Activo'
  });
}

function payload(entityId = loadEntities()[0]?.entity_id){
  return {
    entity_id: entityId,
    fechaInicio: shiftDays(today(), -2),
    fechaFin: shiftDays(today(), 5),
    tipoReposo: 'total',
    estado: 'autorizada'
  };
}

describe('T006/T009 - validación de licencias médicas', () => {
  it('valida trabajador, fechas y enums oficiales', () => {
    worker();
    expect(validateLicense(payload(), loadEntities())).toEqual([]);
    expect(validateLicense(payload('EMP-999'), loadEntities()).join(' ')).toContain('personal');
    expect(validateLicense({ ...payload(), fechaInicio: '2026-13-45' }, loadEntities()).join(' ')).toContain('fecha');
    expect(validateLicense({ ...payload(), fechaFin: shiftDays(today(), -3) }, loadEntities()).join(' ')).toContain('anterior');
    expect(validateLicense({ ...payload(), fechaFin: null }, loadEntities())).toEqual([]);
    expect(validateLicense({ ...payload(), tipoReposo: 'completo' }, loadEntities()).join(' ')).toContain('reposo');
    expect(validateLicense({ ...payload(), estado: 'aprobada' }, loadEntities()).join(' ')).toContain('estado');
  });

  it('rechaza claves y textos con información clínica', () => {
    worker();
    expect(validateLicense({ ...payload(), diagnostico: 'gripe' }, loadEntities()).join(' ')).toContain('clínica');
    expect(validateLicense({ ...payload(), tratamiento: 'reposo' }, loadEntities()).join(' ')).toContain('clínica');
    expect(validateLicense({ ...payload(), observaciones: 'enfermedad' }, loadEntities()).join(' ')).toContain('clínica');
    expect(() => addLicense({ ...payload(), diagnostico: 'gripe' })).toThrow('clínica');
    expect(loadLicenses()).toHaveLength(0);
  });

  it('registra licencias con id, marcas de auditoría y fecha de término abierta', () => {
    worker();
    const license = addLicense({ ...payload(), fechaFin: null, estado: 'pendiente' });
    expect(license.id).toMatch(/^l-/);
    expect(license.createdAt).toBeTruthy();
    expect(license.updatedAt).toBe(license.createdAt);
    expect(license.fechaFin).toBeNull();
    expect(loadLicenses()).toHaveLength(1);
    expect(loadLicenses()[0].entity_id).toBe(loadEntities()[0].entity_id);
  });

  it('permite gestionar licencias solo al administrador', () => {
    worker();
    for(const rolActivo of [ROLES.BARISTA, ROLES.SUPERVISOR, ROLES.CLIENTE]){
      saveRoleState({ rolActivo });
      expect(() => addLicense(payload())).toThrow('Tu rol no permite gestionar licencias médicas');
      expect(loadLicenses()).toHaveLength(0);
    }
    saveRoleState({ rolActivo: ROLES.ADMINISTRADOR });
    const license = addLicense(payload());
    saveRoleState({ rolActivo: ROLES.CLIENTE });
    expect(() => updateLicense(license.id, { tipoReposo: 'parcial' })).toThrow('Tu rol no permite gestionar licencias médicas');
    expect(() => changeLicenseStatus(license.id, 'finalizada')).toThrow('Tu rol no permite gestionar licencias médicas');
    expect(loadLicenses()[0].tipoReposo).toBe('total');
  });

  it('corrige fechas conservando id y no modifica licencias finalizadas', () => {
    worker();
    const license = addLicense(payload());
    const updated = updateLicense(license.id, { fechaInicio: shiftDays(today(), -3), tipoReposo: 'parcial' });
    expect(updated.id).toBe(license.id);
    expect(updated.createdAt).toBe(license.createdAt);
    expect(updated.tipoReposo).toBe('parcial');
    expect(loadLicenses()).toHaveLength(1);

    const finished = changeLicenseStatus(license.id, 'finalizada');
    expect(finished.estado).toBe('finalizada');
    expect(finished.fechaInicio).toBe(shiftDays(today(), -3));
    expect(() => updateLicense(license.id, { tipoReposo: 'total' })).toThrow('finalizada');
    expect(() => changeLicenseStatus(license.id, 'autorizada')).toThrow('finalizada');
    expect(loadLicenses()[0].tipoReposo).toBe('parcial');
  });

  it('aplica transiciones de estado permitidas sin crear registros nuevos', () => {
    worker();
    const license = addLicense({ ...payload(), estado: 'pendiente' });
    expect(changeLicenseStatus(license.id, 'rechazada').estado).toBe('rechazada');
    expect(changeLicenseStatus(license.id, 'pendiente').estado).toBe('pendiente');
    expect(changeLicenseStatus(license.id, 'autorizada').estado).toBe('autorizada');
    expect(() => changeLicenseStatus(license.id, 'pendiente')).toThrow(/estado/);
    expect(loadLicenses()).toHaveLength(1);
  });

  it('informa errores de almacenamiento con StorageError', () => {
    const original = globalThis.localStorage.setItem;
    globalThis.localStorage.setItem = () => { throw new Error('sin espacio'); };
    try{
      expect(() => saveLicenses([])).toThrow(StorageError);
    }finally{
      globalThis.localStorage.setItem = original;
    }
  });
});

describe('T006/T009 - semilla de licencias', () => {
  it('siembra dos licencias ficticias por code y no las duplica', () => {
    seedDemoDataIfEmpty();
    expect(seedFeatureLicensesIfEmpty()).toHaveLength(2);
    const licenses = loadLicenses();
    const entities = loadEntities();
    const byCode = (code) => entities.find(entity => entity.code === code)?.entity_id;

    expect(licenses.map(item => item.entity_id).sort()).toEqual([byCode('EMP-003'), byCode('EMP-004')].sort());
    expect(licenses.find(item => item.entity_id === byCode('EMP-003'))).toMatchObject({ tipoReposo: 'total', estado: 'autorizada' });
    expect(licenses.find(item => item.entity_id === byCode('EMP-004'))).toMatchObject({ tipoReposo: 'parcial', estado: 'autorizada' });
    expect(licenses.every(item => item.fechaInicio <= today() && (item.fechaFin === null || item.fechaFin >= today()))).toBe(true);
    expect(licenses.every(item => !Object.keys(item).some(key => /diagnostico|enfermedad|examen|tratamiento|antecedente/i.test(key)))).toBe(true);

    seedFeatureLicensesIfEmpty();
    expect(loadLicenses()).toHaveLength(2);
  });

  it('omite la semilla si faltan los trabajadores de referencia', () => {
    expect(seedFeatureLicensesIfEmpty()).toEqual([]);
    expect(loadLicenses()).toHaveLength(0);
  });
});
