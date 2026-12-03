// El evento es un único documento: { _id: "main", status: "abierto" | "sorteado", openedAt }.

const EVENT_ID = 'main';

function toEvent(doc) {
  return { status: doc.status, openedAt: doc.openedAt ?? null };
}

/** @param {import('mongodb').Db} db */
export function createEventRepository(db) {
  const collection = db.collection('event');

  return {
    /** Devuelve el evento y lo crea en estado "abierto" si todavía no existe. */
    async getEvent() {
      const doc = await collection.findOneAndUpdate(
        { _id: EVENT_ID },
        { $setOnInsert: { status: 'abierto', openedAt: null } },
        { upsert: true, returnDocument: 'after' },
      );
      return toEvent(doc);
    },

    /**
     * Cambio atómico de "abierto" a "sorteado". Si dos peticiones llegan a la vez,
     * solo una encuentra el documento con status "abierto".
     * @returns {Promise<boolean>} true si esta llamada hizo el cambio.
     */
    async markDrawnIfOpen(openedAt) {
      const doc = await collection.findOneAndUpdate(
        { _id: EVENT_ID, status: 'abierto' },
        { $set: { status: 'sorteado', openedAt } },
        { returnDocument: 'after' },
      );
      return doc !== null;
    },

    async markOpen() {
      await collection.updateOne(
        { _id: EVENT_ID },
        { $set: { status: 'abierto', openedAt: null } },
        { upsert: true },
      );
    },
  };
}
