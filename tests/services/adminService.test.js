import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { UnauthorizedError, ValidationError } from '../../src/domain/errors.js';
import { RESET_CONFIRMATION } from '../../src/services/adminService.js';
import { setup, seed, ADMIN, PUBLIC } from './helpers.js';

describe('adminService.resetDraw', () => {
  it('el reinicio solo lo puede hacer el administrador', async () => {
    const s = setup();
    await seed(s, 3);
    await s.draw.openDraw(ADMIN);
    await assert.rejects(
      s.admin.resetDraw(PUBLIC, { confirmation: RESET_CONFIRMATION }),
      UnauthorizedError,
    );
    await assert.rejects(s.admin.resetDraw(undefined, { confirmation: RESET_CONFIRMATION }), UnauthorizedError);
    assert.equal((await s.repos.events.getEvent()).status, 'sorteado');
    assert.equal((await s.repos.assignments.listAssignments()).length, 3);
  });

  it('exige la confirmación escrita', async () => {
    const s = setup();
    await seed(s, 3);
    await s.draw.openDraw(ADMIN);
    await assert.rejects(s.admin.resetDraw(ADMIN, {}), ValidationError);
    await assert.rejects(s.admin.resetDraw(ADMIN, { confirmation: 'si' }), ValidationError);
    assert.equal((await s.repos.events.getEvent()).status, 'sorteado');
  });

  it('borra las asignaciones y vuelve a abierto', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    await s.draw.openDraw(ADMIN);
    await s.reveal.reveal(id);

    await s.admin.resetDraw(ADMIN, { confirmation: RESET_CONFIRMATION });

    assert.equal((await s.repos.events.getEvent()).status, 'abierto');
    assert.equal((await s.repos.assignments.listAssignments()).length, 0);
    // Tras reiniciar se pueden volver a editar deseos y abrir otro sorteo.
    await s.wishes.updateWishes(id, ['Otra cosa']);
    await s.draw.openDraw(ADMIN);
    assert.equal((await s.reveal.reveal(id)).firstTime, true);
  });
});

describe('adminService.listAssignments', () => {
  it('solo el administrador ve las asignaciones', async () => {
    const s = setup();
    await seed(s, 3);
    await s.draw.openDraw(ADMIN);
    await assert.rejects(s.admin.listAssignments(PUBLIC), UnauthorizedError);
  });

  it('muestra quién da a quién y si ya lo vio', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    await s.draw.openDraw(ADMIN);
    await s.reveal.reveal(id);

    const { status, assignments } = await s.admin.listAssignments(ADMIN);
    assert.equal(status, 'sorteado');
    assert.equal(assignments.length, 3);
    for (const a of assignments) {
      assert.ok(a.giver.name.startsWith('Persona'));
      assert.ok(a.receiver.name.startsWith('Persona'));
    }
    assert.equal(assignments.filter((a) => a.revealedAt).length, 1);
    assert.ok(assignments.find((a) => a.giver.id === id).revealedAt instanceof Date);
  });
});
