import { monthBounds } from './storage.js';
import { loadLicenses } from './license-storage.js';

const OPEN_END = '9999-12-31';
const ESTADOS = Object.freeze({
  DISPONIBLE: 'Disponible',
  NO_DISPONIBLE: 'No disponible — Licencia médica',
  JORNADA_REDUCIDA: 'Jornada reducida — Licencia médica',
  INACTIVO: 'Inactivo'
});

function pad(value){
  return String(value).padStart(2, '0');
}

function today(){
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function resolveDate(fecha){
  return typeof fecha === 'string' && fecha ? fecha : today();
}

function resolveWorker(entity){
  return typeof entity === 'string' ? { entity_id: entity } : (entity || {});
}

function includesDate(license, fecha){
  if(!license || !license.fechaInicio || !fecha) return false;
  return license.fechaInicio <= fecha && (license.fechaFin || OPEN_END) >= fecha;
}

export function leaveOverlapsPeriod(licencia, periodo){
  const bounds = monthBounds(periodo);
  if(!licencia || !bounds || !licencia.fechaInicio) return false;
  return licencia.fechaInicio <= bounds.endDate && (licencia.fechaFin || OPEN_END) >= bounds.startDate;
}

export function activeAuthorizedLeave(entityId, fecha, licenses = null){
  const list = Array.isArray(licenses) ? licenses : loadLicenses();
  const date = resolveDate(fecha);
  const candidates = list.filter(license =>
    license.entity_id === entityId
    && license.estado === 'autorizada'
    && includesDate(license, date)
  );
  return candidates.find(license => license.tipoReposo === 'total')
    || candidates.find(license => license.tipoReposo === 'parcial')
    || null;
}

export function availabilityFor(entity, fecha, licenses = null){
  const worker = resolveWorker(entity);
  const date = resolveDate(fecha);
  const leave = activeAuthorizedLeave(worker.entity_id, date, licenses);
  if(worker.estadoLaboral === 'Inactivo') return { estado: ESTADOS.INACTIVO, licencia: leave };
  if(leave?.tipoReposo === 'total') return { estado: ESTADOS.NO_DISPONIBLE, licencia: leave };
  if(leave?.tipoReposo === 'parcial') return { estado: ESTADOS.JORNADA_REDUCIDA, licencia: leave };
  return { estado: ESTADOS.DISPONIBLE, licencia: null };
}

export function firstAvailableWorker(entities, licensesOrFecha, fecha = null){
  const explicitLicenses = Array.isArray(licensesOrFecha);
  const licenses = explicitLicenses ? licensesOrFecha : null;
  const date = resolveDate(explicitLicenses ? fecha : licensesOrFecha);
  const workers = Array.isArray(entities) ? entities : [];
  const selected = workers.find(entity => {
    const worker = resolveWorker(entity);
    if(worker.estadoLaboral === 'Inactivo') return false;
    return availabilityFor(worker, date, licenses).estado !== ESTADOS.NO_DISPONIBLE;
  });
  return selected?.entity_id || '';
}

export function isWorkerMeasurable(entity, fecha, licenses = null){
  const worker = resolveWorker(entity);
  if(worker.estadoLaboral === 'Inactivo') return false;
  const date = resolveDate(fecha);
  const list = Array.isArray(licenses) ? licenses : loadLicenses();
  const totalLeaves = list.filter(license =>
    license.entity_id === worker.entity_id
    && license.estado === 'autorizada'
    && license.tipoReposo === 'total'
  );
  if(/^\d{4}-\d{2}$/.test(date)){
    return !totalLeaves.some(license => leaveOverlapsPeriod(license, date));
  }
  return !totalLeaves.some(license => includesDate(license, date));
}
