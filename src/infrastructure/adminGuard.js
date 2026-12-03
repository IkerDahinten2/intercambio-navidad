import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (value) => createHash('sha256').update(value, 'utf8').digest();

/**
 * Compara la clave recibida en x-admin-key con ADMIN_KEY en tiempo constante.
 * Se comparan los hash para que la duración no revele la longitud de la clave.
 * @param {unknown} provided Valor del header.
 * @param {string} expected Valor de ADMIN_KEY.
 */
export function isValidAdminKey(provided, expected) {
  if (typeof provided !== 'string' || provided.length === 0) return false;
  if (typeof expected !== 'string' || expected.length === 0) return false;
  return timingSafeEqual(digest(provided), digest(expected));
}
