import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateName,
  validateWishes,
  validateWishImage,
  validatePhoto,
  validateParticipantId,
  DEFAULT_WISH,
  NAME_MAX_LENGTH,
  WISHES_MAX_COUNT,
  WISH_MAX_LENGTH,
  PHOTO_PREFIX,
  PHOTO_MAX_LENGTH,
  WISH_IMAGE_MAX_LENGTH,
  WISH_THUMB_MAX_LENGTH,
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
    assert.deepEqual(validateWishes([' Un libro ', '', '  ', 'Calcetines']), [
      { id: null, text: 'Un libro' },
      { id: null, text: 'Calcetines' },
    ]);
  });

  it('acepta deseos existentes con su id', () => {
    assert.deepEqual(validateWishes([{ id: 'abc', text: ' Bufanda ' }, { text: 'Nuevo' }]), [
      { id: 'abc', text: 'Bufanda' },
      { id: null, text: 'Nuevo' },
    ]);
    assert.throws(() => validateWishes([{ id: 5, text: 'x' }]), ValidationError);
    assert.throws(() => validateWishes([{ id: 'abc' }]), ValidationError);
  });

  it('una lista vacía queda vacía (el servicio pone el deseo por defecto)', () => {
    assert.deepEqual(validateWishes([]), []);
    assert.deepEqual(validateWishes(['  ']), []);
    assert.equal(typeof DEFAULT_WISH, 'string');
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

describe('validateWishImage', () => {
  const ok = (n) => `${PHOTO_PREFIX}${'A'.repeat(n)}`;

  it('acepta imagen y miniatura JPEG dentro del tamaño', () => {
    const image = ok(WISH_IMAGE_MAX_LENGTH - PHOTO_PREFIX.length);
    const thumb = ok(WISH_THUMB_MAX_LENGTH - PHOTO_PREFIX.length);
    assert.deepEqual(validateWishImage(image, thumb), { image, thumb });
  });

  it('rechaza imágenes demasiado grandes, de otro formato o dañadas', () => {
    assert.throws(() => validateWishImage(ok(WISH_IMAGE_MAX_LENGTH), ok(10)), ValidationError);
    assert.throws(() => validateWishImage(ok(10), ok(WISH_THUMB_MAX_LENGTH)), ValidationError);
    assert.throws(() => validateWishImage('data:image/png;base64,AAAA', ok(10)), ValidationError);
    assert.throws(() => validateWishImage(`${PHOTO_PREFIX}no es base64!`, ok(10)), ValidationError);
    assert.throws(() => validateWishImage(ok(10), undefined), ValidationError);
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
