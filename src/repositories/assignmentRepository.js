import { toObjectId } from './ids.js';

function toAssignment(doc) {
  if (!doc) return null;
  return {
    giverId: doc.giverId.toHexString(),
    receiverId: doc.receiverId.toHexString(),
    revealedAt: doc.revealedAt ?? null,
  };
}

/** @param {import('mongodb').Db} db */
export function createAssignmentRepository(db) {
  const collection = db.collection('assignments');
  let indexesReady = null;

  function ensureIndexes() {
    indexesReady ??= collection
      .createIndex({ giverId: 1 }, { unique: true, name: 'giver_unique' })
      .catch((error) => {
        indexesReady = null;
        throw error;
      });
    return indexesReady;
  }

  return {
    /** @param {{ giverId: string, receiverId: string }[]} assignments */
    async saveAssignments(assignments) {
      await ensureIndexes();
      await collection.insertMany(
        assignments.map(({ giverId, receiverId }) => ({
          giverId: toObjectId(giverId),
          receiverId: toObjectId(receiverId),
          revealedAt: null,
        })),
        { ordered: true },
      );
    },

    async findAssignmentByGiver(giverId) {
      const _id = toObjectId(giverId);
      return _id ? toAssignment(await collection.findOne({ giverId: _id })) : null;
    },

    /**
     * Guarda revealedAt solo la primera vez.
     * @returns {Promise<boolean>} true si esta llamada fue la primera revelación.
     */
    async markRevealed(giverId, revealedAt) {
      const _id = toObjectId(giverId);
      if (!_id) return false;
      const { modifiedCount } = await collection.updateOne(
        { giverId: _id, revealedAt: null },
        { $set: { revealedAt } },
      );
      return modifiedCount === 1;
    },

    async listAssignments() {
      const docs = await collection.find({}).toArray();
      return docs.map(toAssignment);
    },

    async deleteAllAssignments() {
      await collection.deleteMany({});
    },
  };
}
