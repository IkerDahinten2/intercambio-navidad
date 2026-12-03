import { requireAdminKey, route } from '../_lib/http.js';
import { getServices } from '../_lib/services.js';

// POST /api/admin/open → { status: "sorteado", participants }
export default route({
  async POST(req) {
    const actor = requireAdminKey(req);
    const { draw } = await getServices();
    return { body: await draw.openDraw(actor) };
  },
});
