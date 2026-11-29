import { LICENSES_KEY, isValidDate, loadEntities, StorageError } from './storage.js';
import { canPerform, loadRoleState } from './roles.js';

const TIPOS_REPOSO = ['total', 'parcial'];
const ESTADOS_LICENCIA = ['pendiente', 'autorizada', 'rechazada', 'finalizada'];
const TRANSICIONES_LICENCIA = {
  pendiente: ['autorizada', 'rechazada'],
  autorizada: ['finalizada'],
  rechazada: ['pendiente'],
  finalizada: []
};
const CAMPOS_PERMITIDOS = new Set([
  'id', 'entity_id', 'entityId', 'fechaInicio', 'fechaFin', 'tipoReposo', 'estado', 'createdAt', 'updatedAt'
]);
const TERMINOS_CLICNICOS = ['diagnostico', 'enfermedad', 'examen', 'tratamiento', 'antecedente'];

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

function generateId(){
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

function normalizeText(value){
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es');
}

function hasClinicalTerm(value){
  const text = normalizeText(value);
  return TERMINOS_CLICNICOS.some(term => text.includes(term));
}

function readLicenses(){
  try{
    const raw = localStorage.getItem(LICENSES_KEY);
    if(!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  }catch(error){
    console.error('No se pudieron leer las licencias médicas del almacenamiento local.', error);
    return [];
  }
}

function writeLicenses(list){
  try{
    localStorage.setItem(LICENSES_KEY, JSON.stringify(list));
    return list;
  }catch(error){
    const message = 'No se pudieron guardar las licencias médicas. Revisa el espacio y los permisos del almacenamiento local.';
    console.error(message, error);
    throw new StorageError(message);
  }
}

function assertCanManageLicenses(){
  if(!canPerform(loadRoleState(), 'license:write')){
    throw new Error('Tu rol no permite gestionar licencias médicas');
  }
}

function canTransition(from, to){
  return from === to || (TRANSICIONES_LICENCIA[from] || []).includes(to);
}

function normalizeFechaFin(value){
  return value === undefined || value === null || value === '' ? null : value;
}

export function loadLicenses(){
  return readLicenses();
}

export function saveLicenses(list){
  return writeLicenses(Array.isArray(list) ? list : []);
}

export function validateLicense(payload = {}, entities = loadEntities(), current = null){
  const errors = [];
  const clinicalMessage = 'Solo se registran ausencias laborales; no se permite información clínica.';

  for(const key of Object.keys(payload)){
    if(!CAMPOS_PERMITIDOS.has(key) || hasClinicalTerm(key)) errors.push(clinicalMessage);
  }
  for(const value of Object.values(payload)){
    if(typeof value === 'string' && hasClinicalTerm(value)) errors.push(clinicalMessage);
  }

  const entityId = payload.entity_id || payload.entityId;
  if(!entityId || !entities.some(entity => entity.entity_id === entityId)){
    errors.push('Selecciona personal válido para la licencia');
  }
  if(!isValidDate(payload.fechaInicio)){
    errors.push('La fecha de inicio debe ser válida (YYYY-MM-DD)');
  }
  const fechaFin = normalizeFechaFin(payload.fechaFin);
  if(fechaFin !== null){
    if(!isValidDate(fechaFin)){
      errors.push('La fecha de término debe ser válida (YYYY-MM-DD)');
    } else if(isValidDate(payload.fechaInicio) && fechaFin < payload.fechaInicio){
      errors.push('La fecha de término no puede ser anterior a la fecha de inicio');
    }
  }
  if(!TIPOS_REPOSO.includes(payload.tipoReposo)){
    errors.push('El tipo de reposo debe ser total o parcial');
  }
  if(!ESTADOS_LICENCIA.includes(payload.estado)){
    errors.push('El estado debe ser pendiente, autorizada, rechazada o finalizada');
  }
  if(current?.estado === 'finalizada'){
    errors.push('Las licencias finalizadas no se pueden modificar');
  }
  if(current && payload.estado && payload.estado !== current.estado && !canTransition(current.estado, payload.estado)){
    errors.push(`Transición de estado inválida de "${current.estado}" a "${payload.estado}"`);
  }

  return [...new Set(errors)];
}

export function addLicense(payload = {}){
  assertCanManageLicenses();
  const errors = validateLicense(payload, loadEntities());
  if(errors.length) throw new Error(errors[0]);
  const now = new Date().toISOString();
  const license = {
    id: `l-${generateId()}`,
    entity_id: String(payload.entity_id || payload.entityId).trim(),
    fechaInicio: payload.fechaInicio,
    fechaFin: normalizeFechaFin(payload.fechaFin),
    tipoReposo: payload.tipoReposo,
    estado: payload.estado,
    createdAt: now,
    updatedAt: now
  };
  const list = loadLicenses();
  list.push(license);
  writeLicenses(list);
  return license;
}

export function updateLicense(id, updates = {}){
  assertCanManageLicenses();
  const list = loadLicenses();
  const idx = list.findIndex(license => license.id === id);
  if(idx === -1) throw new Error('Licencia médica no encontrada');
  const previous = list[idx];
  const merged = { ...previous, ...updates, id: previous.id };
  const errors = validateLicense(merged, loadEntities(), previous);
  if(errors.length) throw new Error(errors[0]);
  const updated = {
    id: previous.id,
    entity_id: String(merged.entity_id).trim(),
    fechaInicio: merged.fechaInicio,
    fechaFin: normalizeFechaFin(merged.fechaFin),
    tipoReposo: merged.tipoReposo,
    estado: merged.estado,
    createdAt: previous.createdAt,
    updatedAt: new Date().toISOString()
  };
  list[idx] = updated;
  writeLicenses(list);
  return updated;
}

export function changeLicenseStatus(id, estado){
  assertCanManageLicenses();
  const list = loadLicenses();
  const idx = list.findIndex(license => license.id === id);
  if(idx === -1) throw new Error('Licencia médica no encontrada');
  const previous = list[idx];
  if(!ESTADOS_LICENCIA.includes(estado)){
    throw new Error('El estado debe ser pendiente, autorizada, rechazada o finalizada');
  }
  if(previous.estado === 'finalizada'){
    throw new Error('Las licencias finalizadas no se pueden modificar');
  }
  if(estado !== previous.estado && !canTransition(previous.estado, estado)){
    throw new Error(`Transición de estado inválida de "${previous.estado}" a "${estado}"`);
  }
  const updated = { ...previous, estado, updatedAt: new Date().toISOString() };
  list[idx] = updated;
  writeLicenses(list);
  return updated;
}

export function seedFeatureLicensesIfEmpty(){
  if(loadLicenses().length > 0) return [];
  const entities = loadEntities();
  const definitions = [
    { code: 'EMP-003', tipoReposo: 'total', startOffset: -2, endOffset: 5 },
    { code: 'EMP-004', tipoReposo: 'parcial', startOffset: -1, endOffset: 3 }
  ];
  const resolved = definitions.map(definition => ({
    ...definition,
    entity_id: entities.find(entity => entity.code === definition.code)?.entity_id
  }));
  if(resolved.some(definition => !definition.entity_id)) return [];

  const now = new Date().toISOString();
  const fecha = today();
  const licenses = resolved.map(definition => ({
    id: `l-seed-${generateId()}`,
    entity_id: definition.entity_id,
    fechaInicio: shiftDays(fecha, definition.startOffset),
    fechaFin: shiftDays(fecha, definition.endOffset),
    tipoReposo: definition.tipoReposo,
    estado: 'autorizada',
    createdAt: now,
    updatedAt: now
  }));
  writeLicenses(licenses);
  return licenses;
}
