import { ConflictError, NotFoundError } from '../domain/errors.js';
import { validateParticipantId, validateWishes } from '../domain/validators.js';
import { toPublicParticipant } from './authorization.js';

/**
 * @param {object} deps
 * @param {ReturnType<import('../repositories/participantRepository.js').createParticipantRepository>} deps.participants
 * @param {ReturnType<import('../repositories/eventRepository.js').createEventRepository>} deps.events
 */
export function createWishService({ participants, events }) {
  return {
    /** Reemplaza la lista de deseos. Solo mientras el sorteo esté abierto. */
    async updateWishes(participantId, wishes) {
      const id = validateParticipantId(participantId);
      const clean = validateWishes(wishes);

      const participant = await participants.findParticipantById(id);
      if (!participant) throw new NotFoundError('No te encontramos en la lista. Vuelve a elegir tu nombre.');

      const event = await events.getEvent();
      if (event.status !== 'abierto') {
        throw new ConflictError('El sorteo ya se hizo y los deseos ya no se pueden cambiar.');
      }

      const updated = await participants.saveWishes(id, clean);
      if (!updated) throw new NotFoundError('No te encontramos en la lista. Vuelve a elegir tu nombre.');
      return toPublicParticipant(updated);
    },
  };
}
