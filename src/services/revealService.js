import { ConflictError, NotFoundError } from '../domain/errors.js';
import { validateParticipantId } from '../domain/validators.js';
import { toPublicParticipant } from './authorization.js';

const NOT_FOUND = 'No te encontramos en la lista. Vuelve a elegir tu nombre.';

/**
 * @param {object} deps
 * @param {ReturnType<import('../repositories/participantRepository.js').createParticipantRepository>} deps.participants
 * @param {ReturnType<import('../repositories/eventRepository.js').createEventRepository>} deps.events
 * @param {ReturnType<import('../repositories/assignmentRepository.js').createAssignmentRepository>} deps.assignments
 * @param {() => Date} [deps.now]
 */
export function createRevealService({ participants, events, assignments, now = () => new Date() }) {
  async function findParticipant(participantId) {
    const id = validateParticipantId(participantId);
    const participant = await participants.findParticipantById(id);
    if (!participant) throw new NotFoundError(NOT_FOUND);
    return participant;
  }

  return {
    /** Estado de una persona: si el sorteo ya está hecho y si ya vio a quién le tocó. */
    async getStatus(participantId) {
      const participant = await findParticipant(participantId);
      const event = await events.getEvent();
      const drawn = event.status === 'sorteado';
      const assignment = drawn ? await assignments.findAssignmentByGiver(participant.id) : null;
      return {
        participant: toPublicParticipant(participant),
        status: event.status,
        drawn,
        revealed: Boolean(assignment?.revealedAt),
      };
    },

    /**
     * Devuelve solo la persona a la que le toca regalar quien lo pide.
     * La primera vez guarda revealedAt; las siguientes devuelve lo mismo.
     */
    async reveal(participantId) {
      const participant = await findParticipant(participantId);
      const event = await events.getEvent();
      if (event.status !== 'sorteado') {
        throw new ConflictError('Todavía no se ha hecho el sorteo. Vuelve cuando te avisen.');
      }

      const assignment = await assignments.findAssignmentByGiver(participant.id);
      if (!assignment) throw new NotFoundError('No encontramos tu resultado. Avísale a quien organiza.');

      const receiver = await participants.findParticipantById(assignment.receiverId);
      if (!receiver) throw new NotFoundError('No encontramos tu resultado. Avísale a quien organiza.');

      const firstTime = await assignments.markRevealed(participant.id, now());
      return { receiver: toPublicParticipant(receiver), firstTime };
    },
  };
}
