import { MongoClient } from 'mongodb';
import { getMongoUri, dbNameFromUri } from './config.js';

// Caché a nivel de módulo: una instancia de la función serverless reutiliza
// la misma conexión entre invocaciones en lugar de abrir una nueva cada vez.
let cachedDbPromise = null;

/** @returns {Promise<import('mongodb').Db>} */
export function getDb() {
  if (!cachedDbPromise) {
    const uri = getMongoUri();
    const client = new MongoClient(uri, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 8000,
    });
    cachedDbPromise = client
      .connect()
      .then((connected) => connected.db(dbNameFromUri(uri)))
      .catch((error) => {
        // Si falla, la próxima invocación vuelve a intentarlo.
        cachedDbPromise = null;
        throw error;
      });
  }
  return cachedDbPromise;
}
