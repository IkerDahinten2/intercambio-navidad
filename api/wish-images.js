import { readBody, readQuery, route } from './_lib/http.js';
import { getServices } from './_lib/services.js';

// GET    /api/wish-images?id=…                               → { image: { id, data } }
// POST   /api/wish-images  { participantId, wishId, image, thumb } → 201 { participant }
// DELETE /api/wish-images?participantId=…&imageId=…         → { participant }
export default route({
  async GET(req) {
    const { id } = readQuery(req);
    const { wishes } = await getServices();
    // Una imagen nunca cambia (si se reemplaza, tiene otro id): el navegador la puede guardar.
    return { body: { image: await wishes.getImage(id) }, cacheControl: 'private, max-age=86400' };
  },

  async POST(req) {
    const { participantId, wishId, image, thumb } = readBody(req);
    const { wishes } = await getServices();
    return { status: 201, body: { participant: await wishes.addImage(participantId, wishId, image, thumb) } };
  },

  async DELETE(req) {
    const { participantId, imageId } = readQuery(req);
    const { wishes } = await getServices();
    return { body: { participant: await wishes.removeImage(participantId, imageId) } };
  },
});
