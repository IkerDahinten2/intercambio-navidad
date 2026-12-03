import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ConflictError, NotFoundError, ValidationError } from '../../src/domain/errors.js';
import { DEFAULT_WISH } from '../../src/domain/validators.js';
import { setup, seed, ADMIN } from './helpers.js';

describe('wishService', () => {
  it('guarda los deseos mientras el sorteo está abierto', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    const updated = await s.wishes.updateWishes(id, ['Un libro', '  Bufanda  ']);
    assert.deepEqual(updated.wishes, ['Un libro', 'Bufanda']);
  });

  it('una persona nueva empieza con el deseo por defecto', async () => {
    const s = setup();
    const [id] = await seed(s, 1);
    assert.deepEqual((await s.repos.participants.findParticipantById(id)).wishes, [DEFAULT_WISH]);
  });

  it('sin deseos guarda el texto por defecto', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    const updated = await s.wishes.updateWishes(id, []);
    assert.deepEqual(updated.wishes, [DEFAULT_WISH]);
  });

  it('después de sortear se pueden agregar deseos', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    await s.wishes.updateWishes(id, ['Un libro']);
    await s.draw.openDraw(ADMIN);
    const updated = await s.wishes.updateWishes(id, ['Un libro', 'Una bufanda']);
    assert.deepEqual(updated.wishes, ['Un libro', 'Una bufanda']);
  });

  it('después de sortear el deseo por defecto se puede reemplazar', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    await s.draw.openDraw(ADMIN);
    const updated = await s.wishes.updateWishes(id, ['Algo nuevo']);
    assert.deepEqual(updated.wishes, ['Algo nuevo']);
  });

  it('después de sortear no se pueden quitar ni cambiar deseos', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    await s.wishes.updateWishes(id, ['Un libro', 'Una bufanda']);
    await s.draw.openDraw(ADMIN);
    await assert.rejects(s.wishes.updateWishes(id, ['Un libro']), ConflictError);
    await assert.rejects(s.wishes.updateWishes(id, ['Un libro', 'Una gorra']), ConflictError);
    await assert.rejects(s.wishes.updateWishes(id, []), ConflictError);
    const saved = await s.repos.participants.findParticipantById(id);
    assert.deepEqual(saved.wishes, ['Un libro', 'Una bufanda']);
  });

  it('quien revela ve los deseos agregados después del sorteo', async () => {
    const s = setup();
    const ids = await seed(s, 3);
    await s.draw.openDraw(ADMIN);
    const { receiverId } = await s.repos.assignments.findAssignmentByGiver(ids[0]);
    await s.wishes.updateWishes(receiverId, ['Chocolates']);
    const { receiver } = await s.reveal.reveal(ids[0]);
    assert.deepEqual(receiver.wishes, ['Chocolates']);
  });

  it('rechaza personas que no existen y datos inválidos', async () => {
    const s = setup();
    await seed(s, 3);
    await assert.rejects(s.wishes.updateWishes('no-existe', ['x']), NotFoundError);
    await assert.rejects(s.wishes.updateWishes(undefined, ['x']), ValidationError);
  });

  it('valida los deseos antes de buscar a la persona', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    await assert.rejects(s.wishes.updateWishes(id, 'no es lista'), ValidationError);
  });
});
