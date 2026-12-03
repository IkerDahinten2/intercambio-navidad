import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { toObjectId, isMongoDuplicate } from '../../src/repositories/ids.js';

describe('toObjectId', () => {
  it('convierte un id hexadecimal de 24 caracteres', () => {
    const id = '0123456789abcdef01234567';
    assert.equal(toObjectId(id).toHexString(), id);
  });

  it('devuelve null para ids con otro formato', () => {
    for (const bad of ['', 'abc', 'zzzzzzzzzzzzzzzzzzzzzzzz', 'aaaaaaaaaaaa', null, 12]) {
      assert.equal(toObjectId(bad), null);
    }
  });
});

describe('isMongoDuplicate', () => {
  it('reconoce el código 11000 de MongoDB', () => {
    assert.equal(isMongoDuplicate({ code: 11000 }), true);
    assert.equal(isMongoDuplicate({ code: 1 }), false);
    assert.equal(Boolean(isMongoDuplicate(null)), false);
  });
});
