import { randomInt as cryptoRandomInt } from 'node:crypto';
import { ValidationError } from './errors.js';

export const MIN_PARTICIPANTS = 3;

/**
 * Baraja una copia del arreglo con Fisher-Yates.
 * @template T
 * @param {T[]} items
 * @param {(max: number) => number} [randomInt] Devuelve un entero en [0, max). Por defecto, crypto.randomInt.
 * @returns {T[]}
 */
export function shuffle(items, randomInt = cryptoRandomInt) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Genera un solo círculo de regalos: order[i] le regala a order[(i + 1) % n].
 * Cada persona da un regalo y recibe uno, nadie se asigna a sí misma
 * y, con 3 o más personas, no hay parejas A↔B.
 *
 * @param {string[]} participantIds
 * @param {(max: number) => number} [randomInt]
 * @returns {{ giverId: string, receiverId: string }[]}
 */
export function drawCircle(participantIds, randomInt = cryptoRandomInt) {
  if (!Array.isArray(participantIds) || participantIds.length < MIN_PARTICIPANTS) {
    throw new ValidationError(
      `Se necesitan al menos ${MIN_PARTICIPANTS} personas para hacer el sorteo.`,
    );
  }
  if (new Set(participantIds).size !== participantIds.length) {
    throw new ValidationError('Hay personas repetidas en la lista del sorteo.');
  }

  const order = shuffle(participantIds, randomInt);
  return order.map((giverId, i) => ({
    giverId,
    receiverId: order[(i + 1) % order.length],
  }));
}
