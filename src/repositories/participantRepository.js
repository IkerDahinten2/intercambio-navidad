import { toObjectId, duplicateError, isMongoDuplicate } from './ids.js';

// Comparación sin distinguir mayúsculas ni acentos: «Ana» y «ana» son el mismo nombre.
const NAME_COLLATION = { locale: 'es', strength: 1 };

function toParticipant(doc) {
  if (!doc) return null;
  return {
    id: doc._id.toHexString(),
    name: doc.name,
    photoBase64: doc.photoBase64 ?? null,
    wishes: doc.wishes ?? [],
    createdAt: doc.createdAt,
  };
}

/** @param {import('mongodb').Db} db */
export function createParticipantRepository(db) {
  const collection = db.collection('participants');
  let indexesReady = null;

  function ensureIndexes() {
    indexesReady ??= collection
      .createIndex({ name: 1 }, { unique: true, collation: NAME_COLLATION, name: 'name_unique' })
      .catch((error) => {
        indexesReady = null;
        throw error;
      });
    return indexesReady;
  }

  return {
    async listParticipants() {
      const docs = await collection.find({}).sort({ createdAt: 1 }).toArray();
      return docs.map(toParticipant);
    },

    async countParticipants() {
      return collection.countDocuments({});
    },

    async findParticipantById(id) {
      const _id = toObjectId(id);
      return _id ? toParticipant(await collection.findOne({ _id })) : null;
    },

    async findParticipantByName(name) {
      return toParticipant(await collection.findOne({ name }, { collation: NAME_COLLATION }));
    },

    /** @param {{ name: string, photoBase64: string | null, wishes: string[], createdAt: Date }} data */
    async insertParticipant(data) {
      await ensureIndexes();
      try {
        const { insertedId } = await collection.insertOne({ ...data });
        return toParticipant({ _id: insertedId, ...data });
      } catch (error) {
        if (isMongoDuplicate(error)) throw duplicateError();
        throw error;
      }
    },

    /** @param {string} id @param {{ name?: string, photoBase64?: string | null }} changes */
    async updateParticipant(id, changes) {
      const _id = toObjectId(id);
      if (!_id) return null;
      await ensureIndexes();
      try {
        const doc = await collection.findOneAndUpdate(
          { _id },
          { $set: changes },
          { returnDocument: 'after' },
        );
        return toParticipant(doc);
      } catch (error) {
        if (isMongoDuplicate(error)) throw duplicateError();
        throw error;
      }
    },

    async saveWishes(id, wishes) {
      const _id = toObjectId(id);
      if (!_id) return null;
      const doc = await collection.findOneAndUpdate(
        { _id },
        { $set: { wishes } },
        { returnDocument: 'after' },
      );
      return toParticipant(doc);
    },

    async deleteParticipant(id) {
      const _id = toObjectId(id);
      if (!_id) return false;
      const { deletedCount } = await collection.deleteOne({ _id });
      return deletedCount === 1;
    },
  };
}
