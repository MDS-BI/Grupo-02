import { availabilityFor } from '../availability.js';
import { loadLicenses } from '../license-storage.js';

const DATA_BY_STATE = Object.freeze({
  'Disponible': 'disponible',
  'No disponible — Licencia médica': 'no-disponible-licencia',
  'Jornada reducida — Licencia médica': 'jornada-reducida-licencia',
  'Inactivo': 'inactivo'
});

export function availabilityLabel(entity, licenses = null){
  const result = availabilityFor(entity, null, licenses || loadLicenses());
  return result.estado;
}

export function createAvailabilityBadge(entity, licenses = null){
  const state = availabilityLabel(entity, licenses);
  const badge = document.createElement('span');
  badge.className = 'availability-badge';
  badge.dataset.availability = DATA_BY_STATE[state] || 'disponible';
  badge.textContent = state;
  if(state === 'Disponible'){
    badge.title = 'Disponible para registrar evaluaciones.';
  } else if(state === 'Inactivo'){
    badge.title = 'Este trabajador está Inactivo; conserva su historial y no se preselecciona.';
  } else {
    const leave = availabilityFor(entity, null, licenses || loadLicenses()).licencia;
    const dates = leave ? ` entre ${leave.fechaInicio} y ${leave.fechaFin || 'fecha abierta'}` : '';
    badge.title = `La licencia médica no elimina asignaciones ni borra evaluaciones históricas${dates}.`;
  }
  return badge;
}
