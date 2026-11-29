import { describe, it, expect, beforeEach } from 'vitest';
import { setActiveConfig, RRHH_CONFIG } from '../../src/module-config.js';
import {
  addDepartment, addEntity, addDepartmentAssignment
} from '../../src/storage.js';
import {
  ROLES, ROLE_OPTIONS, defaultRoleState, normalizeRoleState, saveRoleState, loadRoleState,
  allowedModules, canPerform, isSupervisorContextComplete, isBaristaContextComplete,
  isDocumentInScope, isEntityInScope, filterDocuments, assertCanEditDocument,
  scopeDescription, roleLabel
} from '../../src/roles.js';
import * as rolesModule from '../../src/roles.js';
import * as helpTextModule from '../../src/components/help-text.js';

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
  clear: () => store.clear()
};

beforeEach(() => {
  localStorage.clear();
  setActiveConfig(RRHH_CONFIG);
});

function seedWorkers(){
  const barra = addDepartment({ nombre: 'Barra' });
  const cocina = addDepartment({ nombre: 'Cocina' });
  const ana = addEntity({
    name: 'Ana', surname: 'Torres', code: 'W-001', cargo: 'Barista',
    fechaIngreso: '2026-01-10', estadoLaboral: 'Activo', departamentoId: barra.id_departamento
  });
  const bruno = addEntity({
    name: 'Bruno', surname: 'Díaz', code: 'W-002', cargo: 'Cocinero',
    fechaIngreso: '2026-01-10', estadoLaboral: 'Activo', departamentoId: cocina.id_departamento
  });
  const anaAssignment = addDepartmentAssignment({
    entity_id: ana.entity_id, id_departamento: barra.id_departamento, fecha_inicio: '2026-01-10'
  });
  const brunoAssignment = addDepartmentAssignment({
    entity_id: bruno.entity_id, id_departamento: cocina.id_departamento, fecha_inicio: '2026-01-10'
  });
  return { barra, cocina, ana, bruno, anaAssignment, brunoAssignment };
}

describe('T015-T024 - control de acceso por rol', () => {
  it('usa administrador por defecto y persiste el estado normalizado', () => {
    const state = defaultRoleState();
    expect(state.rolActivo).toBe(ROLES.ADMINISTRADOR);
    expect(normalizeRoleState({ rolActivo: 'invalido', supervisorArea: 'Caja' })).toEqual(state);
    saveRoleState({ rolActivo: ROLES.SUPERVISOR, supervisorArea: 'Barra', supervisorTurno: 'Mañana' });
    expect(loadRoleState().supervisorArea).toBe('Barra');
    expect(roleLabel(ROLES.SUPERVISOR)).toContain('Jefe de Turno');
  });

  it('limita módulos del supervisor y exige área y turno completos', () => {
    const state = { rolActivo: ROLES.SUPERVISOR, supervisorArea: 'Barra', supervisorTurno: '' };
    expect(allowedModules(state)).toEqual(['dashboard', 'documents', 'history', 'evolution']);
    expect(canPerform(state, 'measurement:write')).toBe(true);
    expect(isSupervisorContextComplete(state)).toBe(false);
    expect(scopeDescription(state)).toBe('Selecciona área y turno para ver datos');
    expect(isSupervisorContextComplete({ ...state, supervisorTurno: 'Tarde' })).toBe(true);
  });

  it('filtra mediciones del supervisor por área y turno', () => {
    const { ana } = seedWorkers();
    const state = { rolActivo: ROLES.SUPERVISOR, supervisorArea: 'Barra', supervisorTurno: 'Mañana' };
    const documents = [
      { entity_id: ana.entity_id, area: 'Barra', turno: 'Mañana', resultado: 90 },
      { entity_id: ana.entity_id, area: 'Barra', turno: 'Tarde', resultado: 80 }
    ];
    expect(isDocumentInScope(state, documents[0], 'Barra')).toBe(true);
    expect(isDocumentInScope(state, documents[1], 'Barra')).toBe(false);
    expect(filterDocuments(state, documents, () => 'Barra')).toHaveLength(1);
  });

  it('deja al barista en modo solo lectura con su propio trabajador', () => {
    const { ana } = seedWorkers();
    const state = { rolActivo: ROLES.BARISTA, baristaEntityId: ana.entity_id };
    expect(allowedModules(state)).toEqual(['dashboard', 'history', 'evolution']);
    expect(canPerform(state, 'measurement:write')).toBe(false);
    expect(isBaristaContextComplete(state)).toBe(true);
    expect(isDocumentInScope(state, { entity_id: ana.entity_id }, 'Barra')).toBe(true);
    expect(isDocumentInScope(state, { entity_id: 'otro' }, 'Barra')).toBe(false);
    expect(scopeDescription(state, 'Ana Torres')).toBe('Solo Ana Torres');
  });

  it('ofrece exactamente cuatro roles y normaliza el rol Cliente', () => {
    expect(ROLE_OPTIONS.map(option => option.value)).toEqual([
      ROLES.ADMINISTRADOR, ROLES.SUPERVISOR, ROLES.BARISTA, ROLES.CLIENTE
    ]);
    expect(ROLE_OPTIONS.map(option => option.label)).toEqual([
      'Administrador / Gerente de Cafetería',
      'Jefe de Turno / Supervisor',
      'Barista / Trabajador (Solo lectura)',
      'Cliente / Evaluación de atención'
    ]);
    expect(normalizeRoleState({ rolActivo: ROLES.CLIENTE }).rolActivo).toBe(ROLES.CLIENTE);
    expect(normalizeRoleState({ rolActivo: 'invalido' }).rolActivo).toBe(ROLES.ADMINISTRADOR);
    expect(roleLabel(ROLES.CLIENTE)).toBe('Cliente / Evaluación de atención');
  });

  it('limita la vista del Cliente a client y su alcance a la atención', () => {
    const state = { rolActivo: ROLES.CLIENTE };
    expect(allowedModules(state)).toEqual(['client']);
    expect(allowedModules({ rolActivo: ROLES.ADMINISTRADOR })).toContain('client');
    expect(allowedModules({ rolActivo: ROLES.SUPERVISOR })).not.toContain('client');
    expect(allowedModules({ rolActivo: ROLES.BARISTA })).not.toContain('client');
    expect(scopeDescription(state)).toBe('Solo atención al cliente');
    expect(isEntityInScope(state, { entity_id: 'EMP-001' })).toBe(false);
    expect(isDocumentInScope(state, { entity_id: 'EMP-001' }, 'Barra')).toBe(false);
    expect(() => assertCanEditDocument(state, {})).toThrow('Tu rol no permite registrar ni corregir evaluaciones.');
  });

  it('reserva license:write al administrador y client:rate al Cliente', () => {
    const admin = { rolActivo: ROLES.ADMINISTRADOR };
    expect(canPerform(admin, 'license:write')).toBe(true);
    expect(canPerform(admin, 'license:read')).toBe(true);
    expect(canPerform(admin, 'entity:write')).toBe(true);
    expect(canPerform(admin, 'client:rate')).toBe(false);

    const supervisor = { rolActivo: ROLES.SUPERVISOR };
    expect(canPerform(supervisor, 'availability:read')).toBe(true);
    expect(canPerform(supervisor, 'measurement:write')).toBe(true);
    expect(canPerform(supervisor, 'license:write')).toBe(false);

    const barista = { rolActivo: ROLES.BARISTA };
    expect(canPerform(barista, 'availability:read')).toBe(true);
    expect(canPerform(barista, 'license:write')).toBe(false);
    expect(canPerform(barista, 'client:rate')).toBe(false);

    const cliente = { rolActivo: ROLES.CLIENTE };
    expect(canPerform(cliente, 'client:rate')).toBe(true);
    expect(canPerform(cliente, 'client:read')).toBe(true);
    expect(canPerform(cliente, 'license:write')).toBe(false);
    expect(canPerform(cliente, 'measurement:write')).toBe(false);
  });

  it('impide registrar mediciones fuera del alcance del supervisor', () => {
    const { ana, bruno, anaAssignment, brunoAssignment } = seedWorkers();
    const dependencies = { assignments: [anaAssignment, brunoAssignment], departments: loadDepartmentsSafe() };
    const incomplete = { rolActivo: ROLES.SUPERVISOR, supervisorArea: 'Barra', supervisorTurno: '' };
    expect(() => assertCanEditDocument(incomplete, { asignacionId: anaAssignment.id_historial, turno: 'Mañana' }, dependencies)).toThrow('área de trabajo y el turno');

    const state = { rolActivo: ROLES.SUPERVISOR, supervisorArea: 'Barra', supervisorTurno: 'Mañana' };
    expect(assertCanEditDocument(state, { asignacionId: anaAssignment.id_historial, turno: 'Mañana' }, dependencies)).toBe(true);
    expect(() => assertCanEditDocument(state, { asignacionId: brunoAssignment.id_historial, turno: 'Mañana' }, dependencies)).toThrow('área de trabajo');
    expect(() => assertCanEditDocument(state, { asignacionId: anaAssignment.id_historial, turno: 'Tarde' }, dependencies)).toThrow('turno');
    expect(ana.entity_id).not.toBe(bruno.entity_id);
  });
});

describe('T040 - ayuda compacta del rol activo', () => {
  const ROLE_HELP = rolesModule.ROLE_HELP || helpTextModule.ROLE_HELP;
  const EXPECTED = {
    [ROLES.ADMINISTRADOR]: 'Gestiona personal, áreas de trabajo y metas; también puede consultar la atención.',
    [ROLES.SUPERVISOR]: 'Mide y consulta solo el área y el turno que ha elegido.',
    [ROLES.BARISTA]: 'Consulta solo tu desempeño; no puedes modificar datos.',
    [ROLES.CLIENTE]: 'Evalúa la atención por área de trabajo; no ves datos de personal.'
  };

  it('define los cuatro textos exactos de ayuda por rol', () => {
    expect(ROLE_HELP).toBeTruthy();
    expect(Object.keys(EXPECTED).every(role => role in ROLE_HELP)).toBe(true);
    expect(Object.keys(ROLE_HELP)).toHaveLength(4);
    for(const [role, text] of Object.entries(EXPECTED)){
      expect(ROLE_HELP[role]).toBe(text);
    }
  });
});

function loadDepartmentsSafe(){
  return JSON.parse(localStorage.getItem('erp_base_module:departamentos') || '[]');
}
