import { ObjectId } from 'mongodb';

/**
 * Convierte un id de texto en ObjectId. Devuelve null si no tiene el formato correcto,
 * para que la búsqueda responda «no existe» en vez de lanzar una excepción.
 * @param {string} id
 */
export function toObjectId(id) {
  return typeof id === 'string' && ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : null;
}

/** Error que los servicios reconocen por su código cuando un nombre ya existe. */
export function duplicateError() {
  return Object.assign(new Error('Registro duplicado'), { code: 'DUPLICATE' });
}

export function isMongoDuplicate(error) {
  return error && error.code === 11000;
}
