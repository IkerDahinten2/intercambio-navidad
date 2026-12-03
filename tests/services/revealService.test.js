import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ConflictError, NotFoundError, ValidationError } from '../../src/domain/errors.js';
import { setup, seed, ADMIN } from './helpers.js';

describe('revealService', () => {
  it('revelar antes de sortear falla', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    await assert.rejects(s.reveal.reveal(id), ConflictError);
  });

  it('revelar dos veces devuelve el mismo receptor', async () => {
    const s = setup();
    const [id] = await seed(s, 5);
    await s.draw.openDraw(ADMIN);

    const first = await s.reveal.reveal(id);
    const second = await s.reveal.reveal(id);

    assert.equal(first.firstTime, true);
    assert.equal(second.firstTime, false);
    assert.deepEqual(second.receiver, first.receiver);
    assert.notEqual(first.receiver.id, id);
  });

  it('guarda revealedAt solo la primera vez', async () => {
    let tick = 0;
    const s = setup();
    const [id] = await seed(s, 3);
    await s.draw.openDraw(ADMIN);
    const reveal = (await import('../../src/services/revealService.js')).createRevealService({
      ...s.repos,
      now: () => new Date(2026, 11, 24, 20, 0, tick++),
    });

    await reveal.reveal(id);
    await reveal.reveal(id);
    const saved = await s.repos.assignments.findAssignmentByGiver(id);
    assert.equal(saved.revealedAt.getSeconds(), 0);
  });

  it('devuelve solo el receptor, con nombre y deseos', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    await s.draw.openDraw(ADMIN);
    const result = await s.reveal.reveal(id);
    assert.deepEqual(Object.keys(result).sort(), ['firstTime', 'receiver']);
    assert.deepEqual(Object.keys(result.receiver).sort(), ['id', 'name', 'photoBase64', 'wishes']);
  });

  it('rechaza ids inexistentes o inválidos', async () => {
    const s = setup();
    await seed(s, 3);
    await s.draw.openDraw(ADMIN);
    await assert.rejects(s.reveal.reveal('no-existe'), NotFoundError);
    await assert.rejects(s.reveal.reveal(''), ValidationError);
  });

  it('getStatus indica si está sorteado y si ya reveló', async () => {
    const s = setup();
    const [id] = await seed(s, 3);

    let status = await s.reveal.getStatus(id);
    assert.equal(status.drawn, false);
    assert.equal(status.revealed, false);

    await s.draw.openDraw(ADMIN);
    status = await s.reveal.getStatus(id);
    assert.equal(status.drawn, true);
    assert.equal(status.revealed, false);

    await s.reveal.reveal(id);
    status = await s.reveal.getStatus(id);
    assert.equal(status.revealed, true);
    assert.equal(status.participant.id, id);
  });
});
