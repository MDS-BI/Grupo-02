import { describe, it, expect, beforeEach } from 'vitest';
import { setActiveConfig, RRHH_CONFIG } from '../../src/module-config.js';
import { saveRoleState, ROLES } from '../../src/roles.js';
import { StorageError } from '../../src/storage.js';
import {
  loadClientRatings, saveClientRatings, validateClientRating, addClientRating,
  seedClientRatingsIfEmpty, summarizeClientRatings
} from '../../src/client-ratings.js';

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
  saveRoleState({ rolActivo: ROLES.CLIENTE });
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

function rating(overrides = {}){
  return {
    departamento: 'Barra',
    puntuacion: 5,
    comentario: 'Atención rápida y amable.',
    fecha: today(),
    ...overrides
  };
}

describe('T007/T010 - validación de evaluaciones del Cliente', () => {
  it('acepta una evaluación anónima válida', () => {
    expect(validateClientRating(rating())).toEqual([]);
    expect(validateClientRating({ ...rating(), comentario: null })).toEqual([]);
    expect(validateClientRating({ ...rating(), comentario: 'a'.repeat(240) })).toEqual([]);
  });

  it('rechaza departamentos y puntuaciones fuera de la escala 1 a 5', () => {
    expect(validateClientRating(rating({ departamento: 'Caja' })).join(' ')).toContain('Barra');
    expect(validateClientRating(rating({ puntuacion: 0 })).join(' ')).toContain('1 y 5');
    expect(validateClientRating(rating({ puntuacion: 6 })).join(' ')).toContain('1 y 5');
    expect(validateClientRating(rating({ puntuacion: 4.5 })).join(' ')).toContain('entero');
  });

  it('rechaza fechas futuras y comentarios demasiado largos', () => {
    expect(validateClientRating(rating({ fecha: shiftDays(today(), 1) })).join(' ')).toContain('futura');
    expect(validateClientRating(rating({ fecha: '2026-13-45' })).join(' ')).toContain('fecha');
    expect(validateClientRating(rating({ comentario: 'a'.repeat(241) })).join(' ')).toContain('240');
  });

  it('rechaza identificación de personal y términos clínicos', () => {
    for(const comentario of ['EMP-001', 'Camila Rojas', 'diagnóstico', 'enfermedad', 'tratamiento', 'antecedente']){
      expect(validateClientRating(rating({ comentario })).join(' ')).toContain('clínica');
    }
    expect(validateClientRating(rating({ entity_id: 'EMP-001' })).join(' ')).toContain('anónima');
  });

  it('registra evaluaciones origen cliente sin entity_id y conserva dos opiniones válidas', () => {
    const first = addClientRating(rating());
    const second = addClientRating(rating());
    expect(first.id).toMatch(/^c-/);
    expect(first.origen).toBe('cliente');
    expect(first.entity_id).toBeUndefined();
    expect(first.createdAt).toBeTruthy();
    expect(second.id).not.toBe(first.id);
    expect(loadClientRatings()).toHaveLength(2);
  });

  it('rechaza puntuaciones 0, 6, decimales, fechas futuras y comentarios de más de 240 caracteres', () => {
    for(const puntuacion of [0, 6, 4.5]){
      expect(validateClientRating(rating({ puntuacion })).join(' ')).toMatch(/1 y 5|entero/);
    }
    expect(validateClientRating(rating({ fecha: shiftDays(today(), 1) })).join(' ')).toContain('futura');
    expect(validateClientRating(rating({ comentario: 'a'.repeat(241) })).join(' ')).toContain('240');
  });

  it('rechaza EMP, nombres de personal y términos clínicos en comentarios anónimos', () => {
    const prohibidos = [
      'EMP-001', 'EMP-045', 'Camila Rojas', 'Matías Herrera',
      'diagnóstico', 'enfermedad', 'examen', 'tratamiento', 'antecedente'
    ];
    for(const comentario of prohibidos){
      expect(validateClientRating(rating({ comentario })).join(' ')).toMatch(/anónima|clínica/);
    }
    expect(validateClientRating(rating({ entity_id: 'EMP-045' })).join(' ')).toContain('anónima');
  });

  it('permite dos evaluaciones válidas del mismo departamento y la misma fecha', () => {
    const first = addClientRating(rating({
      departamento: 'Barra', fecha: '2026-01-15', comentario: 'Primera opinión de la barra.'
    }));
    const second = addClientRating(rating({
      departamento: 'Barra', fecha: '2026-01-15', comentario: 'Segunda opinión de la barra.'
    }));

    expect(first.id).not.toBe(second.id);
    expect(loadClientRatings()).toHaveLength(2);
    expect(loadClientRatings().every(item => item.departamento === 'Barra' && item.fecha === '2026-01-15')).toBe(true);
    expect(summarizeClientRatings().porDepartamento.Barra.total).toBe(2);
  });

  it('reserva client:rate para el rol Cliente', () => {
    saveRoleState({ rolActivo: ROLES.ADMINISTRADOR });
    expect(() => addClientRating(rating())).toThrow('Tu rol solo permite consultar y evaluar la atención');
    expect(loadClientRatings()).toHaveLength(0);

    saveRoleState({ rolActivo: ROLES.BARISTA });
    expect(() => addClientRating(rating())).toThrow('Tu rol solo permite consultar y evaluar la atención');

    saveRoleState({ rolActivo: ROLES.CLIENTE });
    expect(addClientRating(rating()).origen).toBe('cliente');
  });

  it('informa errores de almacenamiento con StorageError', () => {
    const original = globalThis.localStorage.setItem;
    globalThis.localStorage.setItem = () => { throw new Error('sin espacio'); };
    try{
      expect(() => saveClientRatings([])).toThrow(StorageError);
    }finally{
      globalThis.localStorage.setItem = original;
    }
  });
});

describe('T007/T010 - semilla y resumen de evaluaciones', () => {
  it('siembra seis evaluaciones demo, dos por departamento, sin duplicarlas', () => {
    expect(seedClientRatingsIfEmpty()).toHaveLength(6);
    const ratings = loadClientRatings();
    expect(ratings.every(item => item.origen === 'demo' && item.fecha === today())).toBe(true);
    expect(ratings.every(item => item.entity_id === undefined)).toBe(true);
    expect(ratings.filter(item => item.departamento === 'Barra').map(item => item.puntuacion)).toEqual([5, 4]);
    expect(ratings.filter(item => item.departamento === 'Cocina').map(item => item.puntuacion)).toEqual([4, 3]);
    expect(ratings.filter(item => item.departamento === 'Salón').map(item => item.puntuacion)).toEqual([5, 4]);

    seedClientRatingsIfEmpty();
    expect(loadClientRatings()).toHaveLength(6);
  });

  it('no sobrescribe evaluaciones registradas por el Cliente', () => {
    const own = addClientRating(rating({ departamento: 'Salón', puntuacion: 1, comentario: '' }));
    expect(seedClientRatingsIfEmpty()).toEqual([]);
    expect(loadClientRatings()).toEqual([own]);
  });

  it('resume totales y promedios por departamento', () => {
    seedClientRatingsIfEmpty();
    const summary = summarizeClientRatings();
    expect(summary.total).toBe(6);
    expect(summary.promedioGeneral).toBe(4.2);
    expect(summary.porDepartamento.Barra).toMatchObject({ total: 2, promedio: 4.5 });
    expect(summary.porDepartamento.Cocina).toMatchObject({ total: 2, promedio: 3.5 });
    expect(summary.porDepartamento.Salón).toMatchObject({ total: 2, promedio: 4.5 });
    expect(summarizeClientRatings([]).total).toBe(0);
  });
});
