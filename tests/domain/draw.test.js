import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { drawCircle, shuffle, MIN_PARTICIPANTS } from '../../src/domain/draw.js';
import { ValidationError } from '../../src/domain/errors.js';

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

/** Recorre el círculo desde la primera persona y cuenta cuántas visita antes de volver. */
function cycleLength(assignments) {
  const next = new Map(assignments.map((a) => [a.giverId, a.receiverId]));
  const start = assignments[0].giverId;
  let current = next.get(start);
  let steps = 1;
  while (current !== start && steps <= assignments.length) {
    current = next.get(current);
    steps += 1;
  }
  return steps;
}

describe('drawCircle', () => {
  for (let n = MIN_PARTICIPANTS; n <= 20; n += 1) {
    it(`con ${n} personas forma un solo círculo válido`, () => {
      for (let round = 0; round < 25; round += 1) {
        const people = ids(n);
        const assignments = drawCircle(people);

        assert.equal(assignments.length, n, 'una asignación por persona');

        const givers = new Set(assignments.map((a) => a.giverId));
        const receivers = new Set(assignments.map((a) => a.receiverId));
        assert.deepEqual([...givers].sort(), [...people].sort(), 'todas dan exactamente un regalo');
        assert.deepEqual([...receivers].sort(), [...people].sort(), 'todas reciben exactamente uno');

        for (const { giverId, receiverId } of assignments) {
          assert.notEqual(giverId, receiverId, 'nadie se asigna a sí misma');
        }

        const next = new Map(assignments.map((a) => [a.giverId, a.receiverId]));
        for (const { giverId, receiverId } of assignments) {
          assert.notEqual(next.get(receiverId), giverId, 'no hay parejas A↔B');
        }

        assert.equal(cycleLength(assignments), n, 'es un solo círculo, no varios');
      }
    });
  }

  it('rechaza menos de 3 personas', () => {
    assert.throws(() => drawCircle(ids(2)), ValidationError);
    assert.throws(() => drawCircle([]), ValidationError);
  });

  it('rechaza personas repetidas', () => {
    assert.throws(() => drawCircle(['a', 'b', 'a']), ValidationError);
  });

  it('no modifica la lista original', () => {
    const people = ids(5);
    const copy = [...people];
    drawCircle(people);
    assert.deepEqual(people, copy);
  });

  it('sigue el orden barajado: order[i] → order[i + 1]', () => {
    // randomInt que siempre devuelve 0: Fisher-Yates produce un orden predecible.
    const order = shuffle(ids(4), () => 0);
    const assignments = drawCircle(ids(4), () => 0);
    assert.deepEqual(
      assignments,
      order.map((giverId, i) => ({ giverId, receiverId: order[(i + 1) % order.length] })),
    );
  });
});

describe('shuffle', () => {
  it('conserva los mismos elementos', () => {
    const people = ids(10);
    assert.deepEqual(shuffle(people).sort(), [...people].sort());
  });

  it('produce órdenes distintos con el azar real', () => {
    const seen = new Set();
    for (let i = 0; i < 50; i += 1) seen.add(shuffle(ids(6)).join(','));
    assert.ok(seen.size > 1);
  });
});
