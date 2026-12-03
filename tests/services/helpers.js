import { createMemoryRepositories } from '../fakes/memoryRepositories.js';
import { createParticipantService } from '../../src/services/participantService.js';
import { createWishService } from '../../src/services/wishService.js';
import { createRevealService } from '../../src/services/revealService.js';
import { createDrawService } from '../../src/services/drawService.js';
import { createAdminService } from '../../src/services/adminService.js';

export const ADMIN = { isAdmin: true };
export const PUBLIC = { isAdmin: false };

/** Arma todos los servicios sobre repositorios en memoria. */
export function setup(overrides = {}) {
  const repos = { ...createMemoryRepositories(), ...overrides };
  return {
    repos,
    participants: createParticipantService(repos),
    wishes: createWishService(repos),
    reveal: createRevealService(repos),
    draw: createDrawService(repos),
    admin: createAdminService(repos),
  };
}

/** Agrega n personas de prueba y devuelve sus ids. */
export async function seed(services, n) {
  const ids = [];
  for (let i = 1; i <= n; i += 1) {
    const created = await services.participants.createParticipant(ADMIN, { name: `Persona ${i}` });
    ids.push(created.id);
  }
  return ids;
}
