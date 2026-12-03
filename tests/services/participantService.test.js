import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../src/domain/errors.js';
import { PHOTO_PREFIX } from '../../src/domain/validators.js';
import { setup, seed, ADMIN, PUBLIC } from './helpers.js';

describe('participantService', () => {
  it('la lista pública no incluye asignaciones', async () => {
    const s = setup();
    await seed(s, 3);
    await s.draw.openDraw(ADMIN);
    const result = await s.participants.listForPublic();
    assert.equal(result.status, 'sorteado');
    assert.equal(result.participants.length, 3);
    for (const p of result.participants) {
      assert.deepEqual(Object.keys(p).sort(), ['id', 'name', 'photoBase64', 'wishes']);
    }
    assert.doesNotMatch(JSON.stringify(result), /receiver|giver|assignment/i);
  });

  it('solo el administrador agrega, edita o elimina', async () => {
    const s = setup();
    const [id] = await seed(s, 1);
    await assert.rejects(s.participants.createParticipant(PUBLIC, { name: 'Alguien' }), UnauthorizedError);
    await assert.rejects(s.participants.updateParticipant(PUBLIC, id, { name: 'Otro' }), UnauthorizedError);
    await assert.rejects(s.participants.deleteParticipant(PUBLIC, id), UnauthorizedError);
  });

  it('agrega con foto opcional', async () => {
    const s = setup();
    const photo = `${PHOTO_PREFIX}AAAA`;
    const created = await s.participants.createParticipant(ADMIN, { name: ' Persona Uno ', photoBase64: photo });
    assert.equal(created.name, 'Persona Uno');
    assert.equal(created.photoBase64, photo);
  });

  it('no permite nombres repetidos, sin importar mayúsculas ni acentos', async () => {
    const s = setup();
    await s.participants.createParticipant(ADMIN, { name: 'María' });
    await assert.rejects(s.participants.createParticipant(ADMIN, { name: 'maria' }), ConflictError);
  });

  it('edita nombre y foto, y puede quitar la foto', async () => {
    const s = setup();
    const created = await s.participants.createParticipant(ADMIN, {
      name: 'Persona Uno',
      photoBase64: `${PHOTO_PREFIX}AAAA`,
    });
    const renamed = await s.participants.updateParticipant(ADMIN, created.id, { name: 'Persona Dos' });
    assert.equal(renamed.name, 'Persona Dos');
    assert.equal(renamed.photoBase64, `${PHOTO_PREFIX}AAAA`);
    const noPhoto = await s.participants.updateParticipant(ADMIN, created.id, { photoBase64: null });
    assert.equal(noPhoto.photoBase64, null);
  });

  it('permite guardar el mismo nombre al editar a la misma persona', async () => {
    const s = setup();
    const created = await s.participants.createParticipant(ADMIN, { name: 'Persona Uno' });
    const same = await s.participants.updateParticipant(ADMIN, created.id, { name: 'persona uno' });
    assert.equal(same.name, 'persona uno');
  });

  it('rechaza ediciones vacías y personas inexistentes', async () => {
    const s = setup();
    const [id] = await seed(s, 1);
    await assert.rejects(s.participants.updateParticipant(ADMIN, id, {}), ValidationError);
    await assert.rejects(s.participants.updateParticipant(ADMIN, 'no-existe', { name: 'X' }), NotFoundError);
    await assert.rejects(s.participants.deleteParticipant(ADMIN, 'no-existe'), NotFoundError);
  });

  it('no permite cambiar participantes después del sorteo', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    await s.draw.openDraw(ADMIN);
    await assert.rejects(s.participants.createParticipant(ADMIN, { name: 'Tarde' }), ConflictError);
    await assert.rejects(s.participants.updateParticipant(ADMIN, id, { name: 'Otro' }), ConflictError);
    await assert.rejects(s.participants.deleteParticipant(ADMIN, id), ConflictError);
  });

  it('elimina mientras está abierto', async () => {
    const s = setup();
    const [id] = await seed(s, 2);
    await s.participants.deleteParticipant(ADMIN, id);
    assert.equal((await s.participants.listForPublic()).participants.length, 1);
  });
});
