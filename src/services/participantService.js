import { ConflictError, NotFoundError, ValidationError } from '../domain/errors.js';
import { validateName, validatePhoto, validateParticipantId } from '../domain/validators.js';
import { defaultWishes } from '../domain/wishes.js';
import { requireAdmin, toPublicParticipant } from './authorization.js';

const DUPLICATE_NAME = 'Ya hay una persona con ese nombre. Agrega un apellido o un apodo.';
const LOCKED = 'El sorteo ya se hizo. Para cambiar participantes, primero reinicia el sorteo.';

/**
 * @param {object} deps
 * @param {ReturnType<import('../repositories/participantRepository.js').createParticipantRepository>} deps.participants
 * @param {ReturnType<import('../repositories/eventRepository.js').createEventRepository>} deps.events
 * @param {ReturnType<import('../repositories/wishImageRepository.js').createWishImageRepository>} [deps.wishImages]
 * @param {() => Date} [deps.now]
 */
export function createParticipantService({ participants, events, wishImages, now = () => new Date() }) {
  async function assertOpen() {
    const event = await events.getEvent();
    if (event.status !== 'abierto') throw new ConflictError(LOCKED);
  }

  async function assertNameFree(name, exceptId) {
    const existing = await participants.findParticipantByName(name);
    if (existing && existing.id !== exceptId) {
      throw new ConflictError(DUPLICATE_NAME, { field: 'name' });
    }
  }

  function rethrowDuplicate(error) {
    if (error && error.code === 'DUPLICATE') throw new ConflictError(DUPLICATE_NAME, { field: 'name' });
    throw error;
  }

  return {
    /** Lista pública: personas con sus deseos y el estado del evento. Nunca incluye asignaciones. */
    async listForPublic() {
      const [event, list] = await Promise.all([events.getEvent(), participants.listParticipants()]);
      return { status: event.status, participants: list.map(toPublicParticipant) };
    },

    async createParticipant(actor, input) {
      requireAdmin(actor);
      const name = validateName(input?.name);
      const photoBase64 = validatePhoto(input?.photoBase64);
      await assertOpen();
      await assertNameFree(name);
      const created = await participants
        .insertParticipant({ name, photoBase64, wishes: defaultWishes(), createdAt: now() })
        .catch(rethrowDuplicate);
      return toPublicParticipant(created);
    },

    /** Cambia nombre y/o foto. photoBase64: null quita la foto; si no viene, se conserva. */
    async updateParticipant(actor, id, input) {
      requireAdmin(actor);
      const participantId = validateParticipantId(id);
      const changes = {};
      if (input?.name !== undefined) changes.name = validateName(input.name);
      if (input?.photoBase64 !== undefined) changes.photoBase64 = validatePhoto(input.photoBase64);
      if (Object.keys(changes).length === 0) {
        throw new ValidationError('No hay cambios para guardar.');
      }
      await assertOpen();
      if (changes.name) await assertNameFree(changes.name, participantId);
      const updated = await participants
        .updateParticipant(participantId, changes)
        .catch(rethrowDuplicate);
      if (!updated) throw new NotFoundError('No encontramos a esa persona.');
      return toPublicParticipant(updated);
    },

    async deleteParticipant(actor, id) {
      requireAdmin(actor);
      const participantId = validateParticipantId(id);
      await assertOpen();
      const deleted = await participants.deleteParticipant(participantId);
      if (!deleted) throw new NotFoundError('No encontramos a esa persona.');
      await wishImages?.deleteWishImagesOfParticipant(participantId);
    },
  };
}
