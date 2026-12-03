import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isValidAdminKey } from '../../src/infrastructure/adminGuard.js';

describe('isValidAdminKey', () => {
  it('acepta la clave correcta', () => {
    assert.equal(isValidAdminKey('clave-de-prueba', 'clave-de-prueba'), true);
  });

  it('rechaza claves incorrectas, vacías o ausentes', () => {
    assert.equal(isValidAdminKey('otra', 'clave-de-prueba'), false);
    assert.equal(isValidAdminKey('clave-de-prueba-larga', 'clave-de-prueba'), false);
    assert.equal(isValidAdminKey('', 'clave-de-prueba'), false);
    assert.equal(isValidAdminKey(undefined, 'clave-de-prueba'), false);
    assert.equal(isValidAdminKey(['clave-de-prueba'], 'clave-de-prueba'), false);
  });

  it('rechaza todo si ADMIN_KEY está vacía', () => {
    assert.equal(isValidAdminKey('', ''), false);
    assert.equal(isValidAdminKey('algo', ''), false);
  });
});
