// Repositorios falsos en memoria con la misma interfaz que los de MongoDB.
// Se usan en las pruebas de servicios y en el servidor local sin base de datos.

import { randomBytes } from 'node:crypto';

const newId = () => randomBytes(12).toString('hex');
// Igual que la collation es/strength 1 del repositorio real: sin mayúsculas ni acentos.
const nameKey = (name) => name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const clone = (value) => structuredClone(value);
const duplicate = () => Object.assign(new Error('Registro duplicado'), { code: 'DUPLICATE' });

export function createMemoryParticipantRepository() {
  const docs = new Map();

  const ensureUnique = (name, exceptId) => {
    for (const doc of docs.values()) {
      if (doc.id !== exceptId && nameKey(doc.name) === nameKey(name)) throw duplicate();
    }
  };

  return {
    async listParticipants() {
      return [...docs.values()].sort((a, b) => a.createdAt - b.createdAt).map(clone);
    },
    async countParticipants() {
      return docs.size;
    },
    async findParticipantById(id) {
      return docs.has(id) ? clone(docs.get(id)) : null;
    },
    async findParticipantByName(name) {
      const found = [...docs.values()].find((doc) => nameKey(doc.name) === nameKey(name));
      return found ? clone(found) : null;
    },
    async insertParticipant(data) {
      ensureUnique(data.name);
      const doc = { id: newId(), photoBase64: null, ...clone(data) };
      docs.set(doc.id, doc);
      return clone(doc);
    },
    async updateParticipant(id, changes) {
      if (!docs.has(id)) return null;
      if (changes.name) ensureUnique(changes.name, id);
      Object.assign(docs.get(id), clone(changes));
      return clone(docs.get(id));
    },
    async saveWishes(id, wishes) {
      if (!docs.has(id)) return null;
      docs.get(id).wishes = clone(wishes);
      return clone(docs.get(id));
    },
    async deleteParticipant(id) {
      return docs.delete(id);
    },
  };
}

export function createMemoryEventRepository() {
  let event = null;
  return {
    async getEvent() {
      event ??= { status: 'abierto', openedAt: null };
      return clone(event);
    },
    async markDrawnIfOpen(openedAt) {
      event ??= { status: 'abierto', openedAt: null };
      if (event.status !== 'abierto') return false;
      event = { status: 'sorteado', openedAt };
      return true;
    },
    async markOpen() {
      event = { status: 'abierto', openedAt: null };
    },
  };
}

export function createMemoryAssignmentRepository() {
  let docs = [];
  return {
    async saveAssignments(assignments) {
      for (const a of assignments) {
        if (docs.some((d) => d.giverId === a.giverId)) throw duplicate();
        docs.push({ giverId: a.giverId, receiverId: a.receiverId, revealedAt: null });
      }
    },
    async findAssignmentByGiver(giverId) {
      const found = docs.find((d) => d.giverId === giverId);
      return found ? clone(found) : null;
    },
    async markRevealed(giverId, revealedAt) {
      const found = docs.find((d) => d.giverId === giverId && d.revealedAt === null);
      if (!found) return false;
      found.revealedAt = revealedAt;
      return true;
    },
    async listAssignments() {
      return docs.map(clone);
    },
    async deleteAllAssignments() {
      docs = [];
    },
  };
}

export function createMemoryWishImageRepository() {
  const docs = new Map();
  return {
    async insertWishImage(image) {
      const id = newId();
      docs.set(id, { id, ...clone(image) });
      return id;
    },
    async findWishImage(id) {
      return docs.has(id) ? clone(docs.get(id)) : null;
    },
    async deleteWishImages(ids) {
      for (const id of ids) docs.delete(id);
    },
    async deleteWishImagesOfParticipant(participantId) {
      for (const [id, doc] of docs) if (doc.participantId === participantId) docs.delete(id);
    },
    /** Solo para pruebas. */
    count() {
      return docs.size;
    },
  };
}

export function createMemoryRepositories() {
  return {
    participants: createMemoryParticipantRepository(),
    events: createMemoryEventRepository(),
    assignments: createMemoryAssignmentRepository(),
    wishImages: createMemoryWishImageRepository(),
  };
}
