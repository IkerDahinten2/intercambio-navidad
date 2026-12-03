import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateName,
  validateWishes,
  validatePhoto,
  validateParticipantId,
  DEFAULT_WISH,
  NAME_MAX_LENGTH,
  WISHES_MAX_COUNT,
  WISH_MAX_LENGTH,
  PHOTO_PREFIX,
  PHOTO_MAX_LENGTH,
} from '../../src/domain/validators.js';
import { ValidationError } from '../../src/domain/errors.js';

describe('validateName', () => {
  it('quita espacios sobrantes', () => {
    assert.equal(validateName('  Persona   Uno  '), 'Persona Uno');
  });

  it('acepta exactamente el máximo', () => {
    assert.equal(validateName('a'.repeat(NAME_MAX_LENGTH)).length, NAME_MAX_LENGTH);
  });

  it('rechaza vacío, muy largo o no texto', () => {
    for (const bad of ['', '   ', 'a'.repeat(NAME_MAX_LENGTH + 1), 42, null, undefined]) {
      assert.throws(() => validateName(bad), ValidationError);
    }
  });
});

describe('validateWishes', () => {
  it('limpia espacios y descarta deseos vacíos', () => {
    assert.deepEqual(validateWishes([' Un libro ', '', '  ', 'Calcetines']), ['Un libro', 'Calcetines']);
  });

  it('guarda el deseo por defecto si no hay ninguno', () => {
    assert.deepEqual(validateWishes([]), [DEFAULT_WISH]);
    assert.deepEqual(validateWishes(['  ']), [DEFAULT_WISH]);
  });

  it('acepta el máximo de deseos y de letras', () => {
    const wishes = Array.from({ length: WISHES_MAX_COUNT }, () => 'x'.repeat(WISH_MAX_LENGTH));
    assert.equal(validateWishes(wishes).length, WISHES_MAX_COUNT);
  });

  it('rechaza demasiados deseos', () => {
    const wishes = Array.from({ length: WISHES_MAX_COUNT + 1 }, (_, i) => `deseo ${i}`);
    assert.throws(() => validateWishes(wishes), ValidationError);
  });

  it('rechaza un deseo demasiado largo', () => {
    assert.throws(() => validateWishes(['x'.repeat(WISH_MAX_LENGTH + 1)]), ValidationError);
  });

  it('rechaza tipos incorrectos', () => {
    assert.throws(() => validateWishes('un libro'), ValidationError);
    assert.throws(() => validateWishes([1, 2]), ValidationError);
    assert.throws(() => validateWishes(null), ValidationError);
  });
});

describe('validatePhoto', () => {
  it('la foto es opcional', () => {
    assert.equal(validatePhoto(undefined), null);
    assert.equal(validatePhoto(null), null);
    assert.equal(validatePhoto(''), null);
  });

  it('acepta un JPEG en base64', () => {
    const photo = `${PHOTO_PREFIX}AAAA`;
    assert.equal(validatePhoto(photo), photo);
  });

  it('rechaza otros formatos, contenido dañado o fotos grandes', () => {
    assert.throws(() => validatePhoto('data:image/png;base64,AAAA'), ValidationError);
    assert.throws(() => validatePhoto(`${PHOTO_PREFIX}<script>`), ValidationError);
    assert.throws(() => validatePhoto(`${PHOTO_PREFIX}${'A'.repeat(PHOTO_MAX_LENGTH)}`), ValidationError);
    assert.throws(() => validatePhoto(123), ValidationError);
  });
});

describe('validateParticipantId', () => {
  it('acepta un identificador de texto', () => {
    assert.equal(validateParticipantId(' abc123 '), 'abc123');
  });

  it('rechaza vacío, no texto o demasiado largo', () => {
    for (const bad of ['', '   ', 5, null, undefined, 'x'.repeat(65)]) {
      assert.throws(() => validateParticipantId(bad), ValidationError);
    }
  });
});
