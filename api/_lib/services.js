// Composición: arma los servicios con los repositorios reales de MongoDB.
// Es el único lugar de api/ que conoce los repositorios y la conexión.

import { getDb } from '../../src/infrastructure/mongoClient.js';
import { createParticipantRepository } from '../../src/repositories/participantRepository.js';
import { createEventRepository } from '../../src/repositories/eventRepository.js';
import { createAssignmentRepository } from '../../src/repositories/assignmentRepository.js';
import { createWishImageRepository } from '../../src/repositories/wishImageRepository.js';
import { createParticipantService } from '../../src/services/participantService.js';
import { createWishService } from '../../src/services/wishService.js';
import { createRevealService } from '../../src/services/revealService.js';
import { createDrawService } from '../../src/services/drawService.js';
import { createAdminService } from '../../src/services/adminService.js';

let overrideRepos = null;
let cachedServices = null;

function build(repos) {
  return {
    participants: createParticipantService(repos),
    wishes: createWishService(repos),
    reveal: createRevealService(repos),
    draw: createDrawService(repos),
    admin: createAdminService(repos),
  };
}

/** @returns {Promise<ReturnType<typeof build>>} */
export async function getServices() {
  if (overrideRepos) return build(overrideRepos);
  if (!cachedServices) {
    const db = await getDb();
    cachedServices = build({
      participants: createParticipantRepository(db),
      events: createEventRepository(db),
      assignments: createAssignmentRepository(db),
      wishImages: createWishImageRepository(db),
    });
  }
  return cachedServices;
}

/**
 * Solo para pruebas y para el servidor local sin base de datos (scripts/dev-server.js).
 * En Vercel nunca se llama.
 */
export function useRepositories(repos) {
  overrideRepos = repos;
}
