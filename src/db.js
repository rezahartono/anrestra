import { createRxDatabase } from "rxdb";
import { getRxStorageDexie } from "rxdb/plugins/storage-dexie";

let databasePromise;

export async function getDatabase() {
  if (!databasePromise) {
    databasePromise = createRxDatabase({
      name: "anrestra",
      storage: getRxStorageDexie()
    }).then(async (db) => {
      await db.addCollections({
        resolutions: {
          schema: {
            version: 0,
            primaryKey: "id",
            type: "object",
            required: ["id", "title", "status", "areaId"],
            properties: {
              id: { type: "string", maxLength: 100 },
              title: { type: "string" },
              status: { type: "string" },
              areaId: { type: "string" },
              data: { type: "object", additionalProperties: true }
            }
          }
        }
      });
      return db;
    });
  }
  return databasePromise;
}

export async function syncResolutions(resolutions) {
  const db = await getDatabase();
  const current = await db.resolutions.find().exec();
  await Promise.all(current.map((doc) => doc.remove()));
  await db.resolutions.bulkInsert(resolutions.map((resolution) => ({
    id: resolution.id,
    title: resolution.title,
    status: resolution.status,
    areaId: resolution.areaId,
    data: resolution
  })));
}
