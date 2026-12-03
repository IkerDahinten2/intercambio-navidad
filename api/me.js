import { readQuery, route } from './_lib/http.js';
import { getServices } from './_lib/services.js';

// GET /api/me?participantId=… → { participant, status, drawn, revealed }
export default route({
  async GET(req) {
    const { participantId } = readQuery(req);
    const { reveal } = await getServices();
    return { body: await reveal.getStatus(participantId) };
  },
});
