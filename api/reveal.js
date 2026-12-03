import { readBody, route } from './_lib/http.js';
import { getServices } from './_lib/services.js';

// POST /api/reveal  { participantId } → { receiver, firstTime }
export default route({
  async POST(req) {
    const { participantId } = readBody(req);
    const { reveal } = await getServices();
    return { body: await reveal.reveal(participantId) };
  },
});
