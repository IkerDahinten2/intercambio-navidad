import { ValidationError } from '../domain/errors.js';
import { requireAdmin } from './authorization.js';

/** Texto que el panel envía en la segunda confirmación del reinicio. */
export const RESET_CONFIRMATION = 'REINICIAR';

/**
 * @param {object} deps
 * @param {ReturnType<import('../repositories/participantRepository.js').createParticipantRepository>} deps.participants
 * @param {ReturnType<import('../repositories/eventRepository.js').createEventRepository>} deps.events
 * @param {ReturnType<import('../repositories/assignmentRepository.js').createAssignmentRepository>} deps.assignments
 */
export function createAdminService({ participants, events, assignments }) {
  return {
    /** Quién le regala a quién y si ya lo vio. Solo para administración. */
    async listAssignments(actor) {
      requireAdmin(actor);
      const [event, list, people] = await Promise.all([
        events.getEvent(),
        assignments.listAssignments(),
        participants.listParticipants(),
      ]);
      const names = new Map(people.map((p) => [p.id, p.name]));
      const unknown = '(persona eliminada)';
      return {
        status: event.status,
        openedAt: event.openedAt,
        assignments: list
          .map((a) => ({
            giver: { id: a.giverId, name: names.get(a.giverId) ?? unknown },
            receiver: { id: a.receiverId, name: names.get(a.receiverId) ?? unknown },
            revealedAt: a.revealedAt,
          }))
          .sort((a, b) => a.giver.name.localeCompare(b.giver.name, 'es')),
      };
    },

    /**
     * Reinicio para corregir errores: borra las asignaciones y vuelve a "abierto".
     * Exige ser administrador y la confirmación escrita.
     */
    async resetDraw(actor, { confirmation } = {}) {
      requireAdmin(actor);
      if (confirmation !== RESET_CONFIRMATION) {
        throw new ValidationError('Falta confirmar el reinicio del sorteo.', { field: 'confirmation' });
      }
      await assignments.deleteAllAssignments();
      await events.markOpen();
      return { status: 'abierto' };
    },
  };
}
