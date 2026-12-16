import { readBody, route } from './_lib/http.js';
import { getServices } from './_lib/services.js';

// PUT /api/wishes  { participantId, wishes: (string | { id, text })[] } → { participant }
export default route({
  async PUT(req) {
    const { participantId, wishes } = readBody(req);
    const services = await getServices();
    return { body: { participant: await services.wishes.updateWishes(participantId, wishes) } };
  },
});
