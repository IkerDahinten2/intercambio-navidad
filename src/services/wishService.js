import { ConflictError, NotFoundError } from '../domain/errors.js';
import { DEFAULT_WISH, validateParticipantId, validateWishes } from '../domain/validators.js';
import { toPublicParticipant } from './authorization.js';

const NOT_FOUND = 'No te encontramos en la lista. Vuelve a elegir tu nombre.';
const ONLY_ADD =
  'El sorteo ya se hizo: puedes agregar deseos, pero no quitar los que ya tenías, porque alguien puede estar buscándolos.';

/** ¿La lista nueva conserva todos los deseos anteriores? El deseo por defecto sí se puede reemplazar. */
function keepsPrevious(previous, next) {
  const remaining = [...next];
  for (const wish of previous) {
    if (wish === DEFAULT_WISH) continue;
    const index = remaining.indexOf(wish);
    if (index === -1) return false;
    remaining.splice(index, 1);
  }
  return true;
}

/**
 * @param {object} deps
 * @param {ReturnType<import('../repositories/participantRepository.js').createParticipantRepository>} deps.participants
 * @param {ReturnType<import('../repositories/eventRepository.js').createEventRepository>} deps.events
 */
export function createWishService({ participants, events }) {
  return {
    /**
     * Reemplaza la lista de deseos.
     * - Con el sorteo abierto: se puede agregar y quitar.
     * - Con el sorteo hecho: solo se puede agregar (los deseos anteriores se conservan).
     */
    async updateWishes(participantId, wishes) {
      const id = validateParticipantId(participantId);
      const clean = validateWishes(wishes);

      const participant = await participants.findParticipantById(id);
      if (!participant) throw new NotFoundError(NOT_FOUND);

      const event = await events.getEvent();
      if (event.status !== 'abierto' && !keepsPrevious(participant.wishes, clean)) {
        throw new ConflictError(ONLY_ADD, { field: 'wishes' });
      }

      const updated = await participants.saveWishes(id, clean);
      if (!updated) throw new NotFoundError(NOT_FOUND);
      return toPublicParticipant(updated);
    },
  };
}
