import { readBody, requireAdminKey, route } from '../_lib/http.js';
import { getServices } from '../_lib/services.js';

// POST /api/admin/reset  { confirmation: "REINICIAR" } → { status: "abierto" }
export default route({
  async POST(req) {
    const actor = requireAdminKey(req);
    const { confirmation } = readBody(req);
    const { admin } = await getServices();
    return { body: await admin.resetDraw(actor, { confirmation }) };
  },
});
