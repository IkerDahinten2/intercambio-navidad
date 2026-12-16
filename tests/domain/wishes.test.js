import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { defaultWishes, isDefaultWish, normalizeWishes } from '../../src/domain/wishes.js';

describe('normalizeWishes', () => {
  it('convierte los textos del formato anterior con un id fijo por posición', () => {
    const stored = ['Un libro', 'Calcetines'];
    assert.deepEqual(normalizeWishes(stored), normalizeWishes(stored), 'mismo id en cada lectura');
    assert.deepEqual(normalizeWishes(stored), [
      { id: 'legacy0', text: 'Un libro', images: [] },
      { id: 'legacy1', text: 'Calcetines', images: [] },
    ]);
  });

  it('deja igual los deseos que ya tienen id e imágenes', () => {
    const wish = { id: 'abc', text: 'Tenis', images: [{ id: 'img1', thumb: 'data:image/jpeg;base64,AA' }] };
    assert.deepEqual(normalizeWishes([wish]), [wish]);
  });

  it('sin deseos devuelve una lista vacía', () => {
    assert.deepEqual(normalizeWishes(undefined), []);
  });
});

describe('defaultWishes', () => {
  it('crea el deseo por defecto sin imágenes', () => {
    const [wish] = defaultWishes();
    assert.ok(isDefaultWish(wish));
    assert.deepEqual(wish.images, []);
  });
});
