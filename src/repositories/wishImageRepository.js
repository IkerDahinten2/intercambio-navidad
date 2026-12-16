import { toObjectId } from './ids.js';

// Imágenes grandes de los deseos. Viven aparte de los participantes para que la lista
// pública (que lleva solo las miniaturas) no pese, y para no acercarse al límite de 16 MB
// por documento de MongoDB.

function toImage(doc) {
  if (!doc) return null;
  return { id: doc._id.toHexString(), participantId: doc.participantId, wishId: doc.wishId, data: doc.data };
}

/** @param {import('mongodb').Db} db */
export function createWishImageRepository(db) {
  const collection = db.collection('wishImages');

  return {
    /** @param {{ participantId: string, wishId: string, data: string, createdAt: Date }} image */
    async insertWishImage(image) {
      const { insertedId } = await collection.insertOne({ ...image });
      return insertedId.toHexString();
    },

    async findWishImage(id) {
      const _id = toObjectId(id);
      return _id ? toImage(await collection.findOne({ _id })) : null;
    },

    async deleteWishImages(ids) {
      const objectIds = ids.map(toObjectId).filter(Boolean);
      if (objectIds.length === 0) return;
      await collection.deleteMany({ _id: { $in: objectIds } });
    },

    async deleteWishImagesOfParticipant(participantId) {
      await collection.deleteMany({ participantId });
    },
  };
}
