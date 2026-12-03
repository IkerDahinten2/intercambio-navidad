import { drawCircle as defaultDrawCircle, MIN_PARTICIPANTS } from '../domain/draw.js';
import { ConflictError, ValidationError } from '../domain/errors.js';
import { requireAdmin } from './authorization.js';

const NOT_ENOUGH = `Se necesitan al menos ${MIN_PARTICIPANTS} personas para abrir el sorteo.`;

/**
 * @param {object} deps
 * @param {ReturnType<import('../repositories/participantRepository.js').createParticipantRepository>} deps.participants
 * @param {ReturnType<import('../repositories/eventRepository.js').createEventRepository>} deps.events
 * @param {ReturnType<import('../repositories/assignmentRepository.js').createAssignmentRepository>} deps.assignments
 * @param {() => Date} [deps.now]
 * @param {typeof defaultDrawCircle} [deps.drawCircle]
 */
export function createDrawService({
  participants,
  events,
  assignments,
  now = () => new Date(),
  drawCircle = defaultDrawCircle,
}) {
  return {
    /**
     * Abre el sorteo una sola vez:
     * 1. Cambio atómico de "abierto" a "sorteado" (un doble clic no genera dos sorteos).
     * 2. Se arma el círculo con las personas registradas y se guardan las asignaciones.
     * 3. Si algo falla después del cambio, se borran las asignaciones parciales
     *    y el estado vuelve a "abierto", para no dejar un sorteo a medias.
     */
    async openDraw(actor) {
      requireAdmin(actor);

      const event = await events.getEvent();
      if (event.status !== 'abierto') throw new ConflictError('El sorteo ya está hecho.');
      if ((await participants.countParticipants()) < MIN_PARTICIPANTS) {
        throw new ValidationError(NOT_ENOUGH);
      }

      const changed = await events.markDrawnIfOpen(now());
      if (!changed) throw new ConflictError('El sorteo ya está hecho.');

      try {
        // Se lee la lista después del cambio de estado: desde aquí ya no se pueden agregar personas.
        const list = await participants.listParticipants();
        if (list.length < MIN_PARTICIPANTS) throw new ValidationError(NOT_ENOUGH);
        const circle = drawCircle(list.map((p) => p.id));
        await assignments.saveAssignments(circle);
        return { status: 'sorteado', participants: circle.length };
      } catch (error) {
        await assignments.deleteAllAssignments();
        await events.markOpen();
        throw error;
      }
    },
  };
}
