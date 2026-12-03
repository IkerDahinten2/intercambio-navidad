import { requireAdminKey, route } from '../_lib/http.js';
import { getServices } from '../_lib/services.js';

// GET /api/admin/assignments → { status, openedAt, assignments: [{ giver, receiver, revealedAt }] }
// El panel también lo usa para comprobar la clave al entrar.
export default route({
  async GET(req) {
    const actor = requireAdminKey(req);
    const { admin } = await getServices();
    return { body: await admin.listAssignments(actor) };
  },
});
