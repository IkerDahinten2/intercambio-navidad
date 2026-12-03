// Lectura de configuración desde variables de entorno.
// Nunca imprimas estos valores en registros ni respuestas.

export const DEFAULT_DB_NAME = 'intercambio-navidad';

export class ConfigError extends Error {
  constructor(variable) {
    super(`Falta la variable de entorno ${variable}.`);
    this.name = 'ConfigError';
    this.variable = variable;
  }
}

function required(env, name) {
  const value = env[name];
  if (typeof value !== 'string' || value.trim() === '') throw new ConfigError(name);
  return value.trim();
}

/** @param {NodeJS.ProcessEnv} [env] */
export function getMongoUri(env = process.env) {
  return required(env, 'MONGODB_URI');
}

/** @param {NodeJS.ProcessEnv} [env] */
export function getAdminKey(env = process.env) {
  return required(env, 'ADMIN_KEY');
}

/**
 * Toma el nombre de la base de datos de la ruta de la URI (…/miBase?…).
 * Si la URI no trae uno, usa DEFAULT_DB_NAME.
 * @param {string} uri
 */
export function dbNameFromUri(uri) {
  const match = /^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]+)/.exec(uri);
  const name = match ? decodeURIComponent(match[1]).trim() : '';
  return name || DEFAULT_DB_NAME;
}
