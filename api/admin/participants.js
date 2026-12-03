import { readBody, requireAdminKey, route } from '../_lib/http.js';
import { getServices } from '../_lib/services.js';

// POST /api/admin/participants  { name, photoBase64? } → 201 { participant }
export default route({
  async POST(req) {
    const actor = requireAdminKey(req);
    const { name, photoBase64 } = readBody(req);
    const { participants } = await getServices();
    return {
      status: 201,
      body: { participant: await participants.createParticipant(actor, { name, photoBase64 }) },
    };
  },
});
