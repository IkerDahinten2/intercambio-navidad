import { route } from './_lib/http.js';
import { getServices } from './_lib/services.js';

// GET /api/participants → { status, participants: [{ id, name, photoBase64, wishes }] }
export default route({
  async GET() {
    const { participants } = await getServices();
    return { body: await participants.listForPublic() };
  },
});
