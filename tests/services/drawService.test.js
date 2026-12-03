import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ConflictError, UnauthorizedError, ValidationError } from '../../src/domain/errors.js';
import { createDrawService } from '../../src/services/drawService.js';
import { setup, seed, ADMIN, PUBLIC } from './helpers.js';

describe('drawService.openDraw', () => {
  it('exige al menos 3 personas', async () => {
    const s = setup();
    await seed(s, 2);
    await assert.rejects(s.draw.openDraw(ADMIN), ValidationError);
    assert.equal((await s.repos.events.getEvent()).status, 'abierto');
  });

  it('solo lo puede abrir el administrador', async () => {
    const s = setup();
    await seed(s, 3);
    await assert.rejects(s.draw.openDraw(PUBLIC), UnauthorizedError);
    await assert.rejects(s.draw.openDraw(undefined), UnauthorizedError);
  });

  it('guarda una asignación por persona y cambia el estado', async () => {
    const s = setup();
    const ids = await seed(s, 6);
    const result = await s.draw.openDraw(ADMIN);
    assert.equal(result.participants, 6);
    assert.equal((await s.repos.events.getEvent()).status, 'sorteado');
    const saved = await s.repos.assignments.listAssignments();
    assert.deepEqual(saved.map((a) => a.giverId).sort(), [...ids].sort());
  });

  it('un doble clic no genera dos sorteos', async () => {
    const s = setup();
    await seed(s, 4);
    const results = await Promise.allSettled([s.draw.openDraw(ADMIN), s.draw.openDraw(ADMIN)]);
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
    assert.ok(results.some((r) => r.status === 'rejected' && r.reason instanceof ConflictError));
    assert.equal((await s.repos.assignments.listAssignments()).length, 4);
  });

  it('una vez sorteado no se puede volver a sortear', async () => {
    const s = setup();
    await seed(s, 3);
    await s.draw.openDraw(ADMIN);
    const before = await s.repos.assignments.listAssignments();
    await assert.rejects(s.draw.openDraw(ADMIN), ConflictError);
    assert.deepEqual(await s.repos.assignments.listAssignments(), before);
  });

  it('si falla al guardar, vuelve a abierto sin asignaciones a medias', async () => {
    const s = setup();
    await seed(s, 3);
    const failing = {
      ...s.repos.assignments,
      async saveAssignments() {
        throw new Error('Se cortó la conexión');
      },
    };
    const draw = createDrawService({ ...s.repos, assignments: failing });
    await assert.rejects(draw.openDraw(ADMIN), /Se cortó la conexión/);
    assert.equal((await s.repos.events.getEvent()).status, 'abierto');
    assert.equal((await s.repos.assignments.listAssignments()).length, 0);
  });
});
