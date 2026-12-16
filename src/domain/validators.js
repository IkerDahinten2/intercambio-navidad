import { ValidationError } from './errors.js';

export const NAME_MAX_LENGTH = 40;
export const WISHES_MAX_COUNT = 20;
export const WISH_MAX_LENGTH = 200;
export const PARTICIPANT_ID_MAX_LENGTH = 64;
const ID_MAX_LENGTH = 64;
export const IMAGES_PER_WISH_MAX = 3;
// Imagen de un deseo: lado mayor de unos 1000px (≈ 200 KB). Miniatura de 112px (≈ 6 KB).
export const WISH_IMAGE_MAX_LENGTH = 320_000;
export const WISH_THUMB_MAX_LENGTH = 30_000;
// Una foto JPEG de unos 200px ocupa decenas de KB; dejamos margen sin permitir archivos grandes.
export const PHOTO_MAX_LENGTH = 150_000;
export const PHOTO_PREFIX = 'data:image/jpeg;base64,';
export const DEFAULT_WISH = 'Te agradeceré lo que sea que salga de tu corazón';

const BASE64_BODY = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * @param {unknown} name
 * @returns {string} Nombre sin espacios sobrantes.
 */
export function validateName(name) {
  if (typeof name !== 'string') {
    throw new ValidationError('Escribe el nombre de la persona.', { field: 'name' });
  }
  const clean = name.trim().replace(/\s+/g, ' ');
  if (clean.length === 0) {
    throw new ValidationError('Escribe el nombre de la persona.', { field: 'name' });
  }
  if (clean.length > NAME_MAX_LENGTH) {
    throw new ValidationError(
      `El nombre puede tener como máximo ${NAME_MAX_LENGTH} letras.`,
      { field: 'name' },
    );
  }
  return clean;
}

/**
 * Limpia la lista de deseos. Cada deseo llega como texto (deseo nuevo) o como { id, text }
 * (deseo que ya existía y conserva sus imágenes). Los textos vacíos se descartan.
 * @param {unknown} wishes
 * @returns {{ id: string | null, text: string }[]}
 */
export function validateWishes(wishes) {
  if (!Array.isArray(wishes)) {
    throw new ValidationError('La lista de deseos no es válida.', { field: 'wishes' });
  }
  const clean = [];
  for (const wish of wishes) {
    const isObject = wish !== null && typeof wish === 'object' && !Array.isArray(wish);
    const raw = isObject ? wish.text : wish;
    if (typeof raw !== 'string') {
      throw new ValidationError('Cada deseo debe ser un texto.', { field: 'wishes' });
    }
    const id = isObject && wish.id !== undefined && wish.id !== null ? wish.id : null;
    if (id !== null && (typeof id !== 'string' || id.length === 0 || id.length > ID_MAX_LENGTH)) {
      throw new ValidationError('La lista de deseos no es válida.', { field: 'wishes' });
    }
    const text = raw.trim();
    if (text.length === 0) continue;
    if (text.length > WISH_MAX_LENGTH) {
      throw new ValidationError(
        `Cada deseo puede tener como máximo ${WISH_MAX_LENGTH} letras.`,
        { field: 'wishes' },
      );
    }
    clean.push({ id, text });
  }
  if (clean.length > WISHES_MAX_COUNT) {
    throw new ValidationError(
      `Puedes guardar como máximo ${WISHES_MAX_COUNT} deseos.`,
      { field: 'wishes' },
    );
  }
  return clean;
}

/**
 * Imagen de un deseo: la grande y su miniatura, las dos JPEG en base64.
 * @param {unknown} image
 * @param {unknown} thumb
 * @returns {{ image: string, thumb: string }}
 */
export function validateWishImage(image, thumb) {
  const check = (value, max, field) => {
    if (typeof value !== 'string' || !value.startsWith(PHOTO_PREFIX)) {
      throw new ValidationError('La imagen debe ser una foto JPEG.', { field });
    }
    if (value.length > max) {
      throw new ValidationError('La imagen es demasiado grande. Prueba con otra.', { field });
    }
    if (!BASE64_BODY.test(value.slice(PHOTO_PREFIX.length))) {
      throw new ValidationError('La imagen está dañada. Prueba con otra.', { field });
    }
    return value;
  };
  return {
    image: check(image, WISH_IMAGE_MAX_LENGTH, 'image'),
    thumb: check(thumb, WISH_THUMB_MAX_LENGTH, 'thumb'),
  };
}

/**
 * Id de un deseo o de una imagen.
 * @param {unknown} id
 * @param {string} message
 * @returns {string}
 */
export function validateItemId(id, message) {
  if (typeof id !== 'string' || id.trim().length === 0 || id.length > ID_MAX_LENGTH) {
    throw new ValidationError(message);
  }
  return id.trim();
}

/**
 * La foto es opcional. Si llega, debe ser un JPEG pequeño en base64 con prefijo data URL.
 * @param {unknown} photo
 * @returns {string | null}
 */
export function validatePhoto(photo) {
  if (photo === undefined || photo === null || photo === '') return null;
  if (typeof photo !== 'string' || !photo.startsWith(PHOTO_PREFIX)) {
    throw new ValidationError('La foto debe ser una imagen JPEG.', { field: 'photoBase64' });
  }
  if (photo.length > PHOTO_MAX_LENGTH) {
    throw new ValidationError('La foto es demasiado grande. Prueba con otra.', {
      field: 'photoBase64',
    });
  }
  if (!BASE64_BODY.test(photo.slice(PHOTO_PREFIX.length))) {
    throw new ValidationError('La foto está dañada. Prueba con otra.', { field: 'photoBase64' });
  }
  return photo;
}

/**
 * @param {unknown} id
 * @returns {string}
 */
export function validateParticipantId(id) {
  if (typeof id !== 'string' || id.trim().length === 0 || id.length > PARTICIPANT_ID_MAX_LENGTH) {
    throw new ValidationError('No sabemos quién eres. Vuelve a elegir tu nombre.', {
      field: 'participantId',
    });
  }
  return id.trim();
}
