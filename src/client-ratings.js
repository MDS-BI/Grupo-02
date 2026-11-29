import { CLIENT_RATINGS_KEY, isValidDate, StorageError } from './storage.js';
import { AREAS, canPerform, loadRoleState } from './roles.js';

const ORIGENES = ['demo', 'cliente'];
const CAMPOS_PERMITIDOS = new Set([
  'id', 'departamento', 'puntuacion', 'comentario', 'fecha', 'origen', 'createdAt', 'updatedAt'
]);
const TERMINOS_CLICNICOS = ['diagnostico', 'enfermedad', 'examen', 'tratamiento', 'antecedente'];
const NOMBRES_PERSONAL = [
  'camila rojas', 'ignacio fuentes', 'valentina soto', 'matias herrera', 'javiera munoz', 'rodrigo silva',
  'camila', 'ignacio', 'valentina', 'matias', 'javiera', 'rodrigo'
];
const MENSAJE_PRIVACIDAD = 'La evaluación es anónima: no se vincula a trabajadores ni incluye información clínica.';

function pad(value){
  return String(value).padStart(2, '0');
}

function today(){
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function generateId(){
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

function normalizeText(value){
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .trim();
}

function hasClinicalTerm(value){
  const text = normalizeText(value);
  return TERMINOS_CLICNICOS.some(term => text.includes(term));
}

function identifiesWorker(value){
  const text = normalizeText(value);
  return /emp-\d+/i.test(text) || NOMBRES_PERSONAL.some(name => text.includes(name));
}

function readRatings(){
  try{
    const raw = localStorage.getItem(CLIENT_RATINGS_KEY);
    if(!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  }catch(error){
    console.error('No se pudieron leer las evaluaciones del cliente del almacenamiento local.', error);
    return [];
  }
}

function writeRatings(list){
  try{
    localStorage.setItem(CLIENT_RATINGS_KEY, JSON.stringify(list));
    return list;
  }catch(error){
    const message = 'No se pudieron guardar las evaluaciones del cliente. Revisa el espacio y los permisos del almacenamiento local.';
    console.error(message, error);
    throw new StorageError(message);
  }
}

function resolveScore(value){
  if(typeof value === 'string' && value.trim() !== '') return Number(value);
  return value;
}

function average(values){
  if(values.length === 0) return 0;
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
}

export function loadClientRatings(){
  return readRatings();
}

export function saveClientRatings(list){
  return writeRatings(Array.isArray(list) ? list : []);
}

export function validateClientRating(payload = {}){
  const errors = [];

  for(const key of Object.keys(payload)){
    if(!CAMPOS_PERMITIDOS.has(key) || hasClinicalTerm(key)) errors.push(MENSAJE_PRIVACIDAD);
  }
  for(const value of Object.values(payload)){
    if(typeof value === 'string' && (hasClinicalTerm(value) || identifiesWorker(value))){
      errors.push(MENSAJE_PRIVACIDAD);
    }
  }

  if(!AREAS.includes(payload.departamento)){
    errors.push('Selecciona un área de trabajo válida: Barra, Cocina o Salón');
  }

  const score = resolveScore(payload.puntuacion);
  if(!Number.isInteger(score) || score < 1 || score > 5){
    errors.push('La puntuación debe ser un número entero entre 1 y 5');
  }

  if(!isValidDate(payload.fecha)){
    errors.push('La fecha debe ser válida (YYYY-MM-DD)');
  } else if(payload.fecha > today()){
    errors.push('La fecha no puede ser futura');
  }

  const comentario = payload.comentario;
  if(comentario !== undefined && comentario !== null){
    if(typeof comentario !== 'string'){
      errors.push('El comentario debe ser texto');
    } else if(comentario.length > 240){
      errors.push('El comentario no puede superar los 240 caracteres');
    }
  }

  if(payload.origen !== undefined && !ORIGENES.includes(payload.origen)){
    errors.push('El origen debe ser demo o cliente');
  }

  return [...new Set(errors)];
}

export function addClientRating(payload = {}){
  if(!canPerform(loadRoleState(), 'client:rate')){
    throw new Error('Tu rol solo permite consultar y evaluar la atención por área de trabajo.');
  }
  const errors = validateClientRating(payload);
  if(errors.length) throw new Error(errors[0]);
  const now = new Date().toISOString();
  const comentario = payload.comentario === undefined || payload.comentario === null
    ? null
    : String(payload.comentario).trim() || null;
  const rating = {
    id: `c-${generateId()}`,
    departamento: payload.departamento,
    puntuacion: resolveScore(payload.puntuacion),
    comentario,
    fecha: payload.fecha,
    origen: 'cliente',
    createdAt: now,
    updatedAt: now
  };
  const list = loadClientRatings();
  list.push(rating);
  writeRatings(list);
  return rating;
}

export function seedClientRatingsIfEmpty(){
  if(loadClientRatings().length > 0) return [];
  const definitions = [
    { departamento: 'Barra', puntuacion: 5, comentario: 'Atención rápida y amable.' },
    { departamento: 'Barra', puntuacion: 4, comentario: 'Buena organización en la barra.' },
    { departamento: 'Cocina', puntuacion: 4, comentario: 'Platos bien presentados.' },
    { departamento: 'Cocina', puntuacion: 3, comentario: 'Espera moderada en cocina.' },
    { departamento: 'Salón', puntuacion: 5, comentario: 'Ambiente limpio y cómodo.' },
    { departamento: 'Salón', puntuacion: 4, comentario: 'Atención cercana en salón.' }
  ];
  const now = new Date().toISOString();
  const fecha = today();
  const ratings = definitions.map(definition => ({
    id: `c-seed-${generateId()}`,
    departamento: definition.departamento,
    puntuacion: definition.puntuacion,
    comentario: definition.comentario,
    fecha,
    origen: 'demo',
    createdAt: now,
    updatedAt: now
  }));
  writeRatings(ratings);
  return ratings;
}

export function summarizeClientRatings(ratings = loadClientRatings()){
  const list = Array.isArray(ratings) ? ratings : [];
  const porDepartamento = {};
  for(const area of AREAS){
    const scores = list
      .filter(rating => rating.departamento === area && Number.isFinite(Number(rating.puntuacion)))
      .map(rating => Number(rating.puntuacion));
    const distribucion = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for(const score of scores){
      if(distribucion[score] !== undefined) distribucion[score] += 1;
    }
    porDepartamento[area] = { total: scores.length, promedio: average(scores), distribucion };
  }
  const allScores = list
    .filter(rating => Number.isFinite(Number(rating.puntuacion)))
    .map(rating => Number(rating.puntuacion));
  return { total: list.length, promedioGeneral: average(allScores), porDepartamento };
}
