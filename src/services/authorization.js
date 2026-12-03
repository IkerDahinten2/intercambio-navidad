import { UnauthorizedError } from '../domain/errors.js';

/**
 * Las acciones de administración reciben quién las pide: { isAdmin: boolean }.
 * El handler HTTP decide isAdmin con el guard de x-admin-key; el servicio lo vuelve a exigir,
 * para que ninguna ruta nueva pueda saltarse la regla por olvido.
 * @param {{ isAdmin?: boolean } | undefined} actor
 */
export function requireAdmin(actor) {
  if (!actor || actor.isAdmin !== true) {
    throw new UnauthorizedError('Esta acción es solo para la persona que organiza el intercambio.');
  }
}

/** Forma pública de un participante: sin datos internos. */
export function toPublicParticipant(participant) {
  return {
    id: participant.id,
    name: participant.name,
    photoBase64: participant.photoBase64 ?? null,
    wishes: participant.wishes ?? [],
  };
}
