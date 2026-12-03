import { readBody, readQuery, requireAdminKey, route } from '../../_lib/http.js';
import { getServices } from '../../_lib/services.js';

// PUT    /api/admin/participants/:id  { name?, photoBase64? } → { participant }
// DELETE /api/admin/participants/:id → { ok: true }
export default route({
  async PUT(req) {
    const actor = requireAdminKey(req);
    const { id } = readQuery(req);
    const { name, photoBase64 } = readBody(req);
    const { participants } = await getServices();
    return { body: { participant: await participants.updateParticipant(actor, id, { name, photoBase64 }) } };
  },

  async DELETE(req) {
    const actor = requireAdminKey(req);
    const { id } = readQuery(req);
    const { participants } = await getServices();
    await participants.deleteParticipant(actor, id);
    return { body: { ok: true } };
  },
});
