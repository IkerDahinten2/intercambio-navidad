import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { useRepositories } from '../../api/_lib/services.js';
import { createMemoryRepositories } from '../fakes/memoryRepositories.js';
import participantsHandler from '../../api/participants.js';
import meHandler from '../../api/me.js';
import wishesHandler from '../../api/wishes.js';
import wishImagesHandler from '../../api/wish-images.js';
import revealHandler from '../../api/reveal.js';
import adminParticipantsHandler from '../../api/admin/participants.js';
import adminParticipantHandler from '../../api/admin/participants/[id].js';
import openHandler from '../../api/admin/open.js';
import assignmentsHandler from '../../api/admin/assignments.js';
import resetHandler from '../../api/admin/reset.js';

const KEY = 'clave-de-prueba';
process.env.ADMIN_KEY = KEY;

/** Simula req/res de Vercel y devuelve { status, body, headers }. */
async function call(handler, { method = 'GET', body, query = {}, admin = false, headers = {} } = {}) {
  const req = {
    method,
    body,
    query,
    headers: { ...(admin ? { 'x-admin-key': KEY } : {}), ...headers },
  };
  const res = {
    statusCode: 200,
    headers: {},
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
    end(payload) {
      this.payload = payload;
    },
  };
  await handler(req, res);
  return { status: res.statusCode, body: JSON.parse(res.payload), headers: res.headers };
}

async function addPeople(n) {
  const ids = [];
  for (let i = 1; i <= n; i += 1) {
    const r = await call(adminParticipantsHandler, { method: 'POST', admin: true, body: { name: `Persona ${i}` } });
    assert.equal(r.status, 201);
    ids.push(r.body.participant.id);
  }
  return ids;
}

beforeEach(() => useRepositories(createMemoryRepositories()));

describe('API pública', () => {
  it('GET /api/participants devuelve personas y estado, sin asignaciones', async () => {
    await addPeople(3);
    await call(openHandler, { method: 'POST', admin: true });
    const r = await call(participantsHandler);
    assert.equal(r.status, 200);
    assert.equal(r.body.status, 'sorteado');
    assert.equal(r.body.participants.length, 3);
    assert.doesNotMatch(JSON.stringify(r.body), /receiver|giver/);
    assert.equal(r.headers['cache-control'], 'no-store');
  });

  it('responde 405 a métodos no permitidos', async () => {
    const r = await call(participantsHandler, { method: 'POST' });
    assert.equal(r.status, 405);
    assert.equal(r.headers.allow, 'GET');
  });

  it('GET /api/me indica sorteado y revelado', async () => {
    const [id] = await addPeople(3);
    let r = await call(meHandler, { query: { participantId: id } });
    assert.deepEqual([r.status, r.body.drawn, r.body.revealed], [200, false, false]);
    r = await call(meHandler, { query: {} });
    assert.equal(r.status, 400);
  });

  it('PUT /api/wishes: antes y después del sorteo se agrega, edita y quita', async () => {
    const [id] = await addPeople(3);
    let r = await call(wishesHandler, { method: 'PUT', body: { participantId: id, wishes: ['Un libro'] } });
    assert.equal(r.status, 200);
    const [libro] = r.body.participant.wishes;
    assert.equal(libro.text, 'Un libro');

    await call(openHandler, { method: 'POST', admin: true });
    r = await call(wishesHandler, { method: 'PUT', body: { participantId: id, wishes: [{ id: libro.id, text: 'Un libro de cocina' }, 'Otra'] } });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.participant.wishes.map((w) => w.text), ['Un libro de cocina', 'Otra']);

    r = await call(wishesHandler, { method: 'PUT', body: { participantId: id, wishes: ['Otra'] } });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.participant.wishes.map((w) => w.text), ['Otra']);
  });

  it('/api/wish-images: sube, muestra ampliada y quita una imagen', async () => {
    const [id] = await addPeople(3);
    const { body } = await call(wishesHandler, { method: 'PUT', body: { participantId: id, wishes: ['Tenis'] } });
    const wishId = body.participant.wishes[0].id;
    const image = 'data:image/jpeg;base64,' + 'A'.repeat(300);
    const thumb = 'data:image/jpeg;base64,' + 'B'.repeat(30);

    let r = await call(wishImagesHandler, { method: 'POST', body: { participantId: id, wishId, image, thumb } });
    assert.equal(r.status, 201);
    const [saved] = r.body.participant.wishes[0].images;
    assert.equal(saved.thumb, thumb);

    r = await call(wishImagesHandler, { query: { id: saved.id } });
    assert.equal(r.status, 200);
    assert.equal(r.body.image.data, image);
    assert.equal(r.headers['cache-control'], 'private, max-age=86400');

    r = await call(wishImagesHandler, { method: 'DELETE', query: { participantId: id, imageId: saved.id } });
    assert.deepEqual([r.status, r.body.participant.wishes[0].images], [200, []]);

    r = await call(wishImagesHandler, { query: { id: saved.id } });
    assert.equal(r.status, 404);
    r = await call(wishImagesHandler, { method: 'POST', body: { participantId: id, wishId, image: 'no', thumb } });
    assert.equal(r.status, 400);
    r = await call(wishImagesHandler, { method: 'PUT' });
    assert.equal(r.status, 405);
  });

  it('POST /api/reveal antes del sorteo responde 409 con mensaje claro', async () => {
    const [id] = await addPeople(3);
    const r = await call(revealHandler, { method: 'POST', body: { participantId: id } });
    assert.equal(r.status, 409);
    assert.match(r.body.error.message, /Todavía no se ha hecho el sorteo/);
  });

  it('POST /api/reveal devuelve solo el receptor y lo mismo la segunda vez', async () => {
    const [id] = await addPeople(4);
    await call(openHandler, { method: 'POST', admin: true });
    const first = await call(revealHandler, { method: 'POST', body: { participantId: id } });
    const second = await call(revealHandler, { method: 'POST', body: { participantId: id } });
    assert.equal(first.status, 200);
    assert.equal(first.body.firstTime, true);
    assert.equal(second.body.firstTime, false);
    assert.deepEqual(second.body.receiver, first.body.receiver);
  });

  it('acepta el body como texto JSON y rechaza JSON inválido o con otra forma', async () => {
    const [id] = await addPeople(3);
    let r = await call(wishesHandler, { method: 'PUT', body: JSON.stringify({ participantId: id, wishes: [] }) });
    assert.equal(r.status, 200);
    r = await call(wishesHandler, { method: 'PUT', body: '{no es json' });
    assert.equal(r.status, 400);
    r = await call(wishesHandler, { method: 'PUT', body: [1, 2] });
    assert.equal(r.status, 400);
  });

  it('las personas inexistentes responden 404', async () => {
    await addPeople(3);
    const r = await call(meHandler, { query: { participantId: 'no-existe' } });
    assert.equal(r.status, 404);
  });
});

describe('API de administración', () => {
  const adminCalls = [
    [adminParticipantsHandler, 'POST', { name: 'X' }, {}],
    [adminParticipantHandler, 'PUT', { name: 'X' }, { id: 'x' }],
    [adminParticipantHandler, 'DELETE', undefined, { id: 'x' }],
    [openHandler, 'POST', undefined, {}],
    [assignmentsHandler, 'GET', undefined, {}],
    [resetHandler, 'POST', { confirmation: 'REINICIAR' }, {}],
  ];

  it('todas las rutas responden 401 sin clave o con clave incorrecta', async () => {
    for (const [handler, method, body, query] of adminCalls) {
      const without = await call(handler, { method, body, query });
      assert.equal(without.status, 401, `${method} sin clave`);
      const wrong = await call(handler, { method, body, query, headers: { 'x-admin-key': 'mala' } });
      assert.equal(wrong.status, 401, `${method} con clave incorrecta`);
    }
  });

  it('abrir con menos de 3 personas responde 400', async () => {
    await addPeople(2);
    const r = await call(openHandler, { method: 'POST', admin: true });
    assert.equal(r.status, 400);
  });

  it('abrir dos veces responde 409 la segunda', async () => {
    await addPeople(3);
    assert.equal((await call(openHandler, { method: 'POST', admin: true })).status, 200);
    assert.equal((await call(openHandler, { method: 'POST', admin: true })).status, 409);
  });

  it('edita y elimina participantes por id', async () => {
    const [id] = await addPeople(2);
    let r = await call(adminParticipantHandler, { method: 'PUT', admin: true, query: { id }, body: { name: 'Nuevo nombre' } });
    assert.equal(r.status, 200);
    assert.equal(r.body.participant.name, 'Nuevo nombre');
    r = await call(adminParticipantHandler, { method: 'DELETE', admin: true, query: { id } });
    assert.deepEqual([r.status, r.body.ok], [200, true]);
    r = await call(adminParticipantHandler, { method: 'DELETE', admin: true, query: { id } });
    assert.equal(r.status, 404);
  });

  it('nombre repetido responde 409 con el campo', async () => {
    await addPeople(1);
    const r = await call(adminParticipantsHandler, { method: 'POST', admin: true, body: { name: 'persona 1' } });
    assert.equal(r.status, 409);
    assert.equal(r.body.error.field, 'name');
  });

  it('asignaciones y reinicio', async () => {
    await addPeople(3);
    await call(openHandler, { method: 'POST', admin: true });
    let r = await call(assignmentsHandler, { admin: true });
    assert.equal(r.body.assignments.length, 3);

    r = await call(resetHandler, { method: 'POST', admin: true, body: {} });
    assert.equal(r.status, 400);
    r = await call(resetHandler, { method: 'POST', admin: true, body: { confirmation: 'REINICIAR' } });
    assert.deepEqual([r.status, r.body.status], [200, 'abierto']);
    r = await call(assignmentsHandler, { admin: true });
    assert.equal(r.body.assignments.length, 0);
  });

  it('un error inesperado responde 500 con mensaje genérico', async () => {
    const repos = createMemoryRepositories();
    repos.participants.listParticipants = async () => {
      throw new Error('detalle interno que no debe salir');
    };
    useRepositories(repos);
    const original = console.error;
    console.error = () => {};
    try {
      const r = await call(participantsHandler);
      assert.equal(r.status, 500);
      assert.doesNotMatch(r.body.error.message, /detalle interno/);
    } finally {
      console.error = original;
    }
  });
});
