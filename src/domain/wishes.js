import { randomBytes } from 'node:crypto';
import { DEFAULT_WISH } from './validators.js';

/** Id corto y aleatorio para un deseo nuevo. */
export const newWishId = () => randomBytes(8).toString('hex');

/** Lista con solo el deseo por defecto, para quien no ha escrito nada. */
export const defaultWishes = () => [{ id: newWishId(), text: DEFAULT_WISH, images: [] }];

export const isDefaultWish = (wish) => wish.text === DEFAULT_WISH;

/**
 * Convierte los deseos guardados a la forma { id, text, images }.
 * Los deseos guardados antes como texto reciben un id fijo por posición, para que
 * el mismo deseo tenga el mismo id en cada lectura hasta que se vuelva a guardar.
 * @param {unknown} raw
 * @returns {{ id: string, text: string, images: { id: string, thumb: string }[] }[]}
 */
export function normalizeWishes(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map((wish, index) =>
    typeof wish === 'string'
      ? { id: `legacy${index}`, text: wish, images: [] }
      : {
          id: String(wish.id),
          text: String(wish.text),
          images: Array.isArray(wish.images)
            ? wish.images.map((image) => ({ id: String(image.id), thumb: image.thumb }))
            : [],
        },
  );
}
