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

  it('editar deseos después de sortear falla', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    await s.draw.openDraw(ADMIN);
    await assert.rejects(s.wishes.updateWishes(id, ['Algo nuevo']), ConflictError);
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
