import { ConflictError, NotFoundError, ValidationError } from '../domain/errors.js';
import {
  IMAGES_PER_WISH_MAX,
  validateItemId,
  validateParticipantId,
  validateWishImage,
  validateWishes,
} from '../domain/validators.js';
import { defaultWishes, isDefaultWish, newWishId, normalizeWishes } from '../domain/wishes.js';
import { toPublicParticipant } from './authorization.js';

const NOT_FOUND = 'No te encontramos en la lista. Vuelve a elegir tu nombre.';
const WISH_NOT_FOUND = 'Ese deseo ya no está en la lista. Recarga la página.';
const IMAGE_NOT_FOUND = 'Esa imagen ya no existe.';
const DEFAULT_NO_IMAGES = 'Primero escribe tu deseo; después le puedes agregar fotos.';
const TOO_MANY_IMAGES = `Cada deseo puede tener como máximo ${IMAGES_PER_WISH_MAX} fotos.`;

/**
 * Deseos e imágenes de cada persona. Se pueden agregar, editar y quitar en cualquier
 * momento, también después del sorteo: quien revela ve siempre la lista actual.
 * @param {object} deps
 * @param {ReturnType<import('../repositories/participantRepository.js').createParticipantRepository>} deps.participants
 * @param {ReturnType<import('../repositories/wishImageRepository.js').createWishImageRepository>} deps.wishImages
 * @param {() => Date} [deps.now]
 */
export function createWishService({ participants, wishImages, now = () => new Date() }) {
  async function load(participantId) {
    const participant = await participants.findParticipantById(participantId);
    if (!participant) throw new NotFoundError(NOT_FOUND);
    return { participant, wishes: normalizeWishes(participant.wishes) };
  }

  async function save(participantId, wishes) {
    const updated = await participants.saveWishes(participantId, wishes);
    if (!updated) throw new NotFoundError(NOT_FOUND);
    return toPublicParticipant(updated);
  }

  return {
    /**
     * Reemplaza la lista de deseos. Los deseos que llegan con su id conservan sus imágenes;
     * los que desaparecen de la lista se borran junto con sus imágenes.
     */
    async updateWishes(participantId, input) {
      const id = validateParticipantId(participantId);
      const clean = validateWishes(input);
      const { wishes: previous } = await load(id);

      const byId = new Map(previous.map((wish) => [wish.id, wish]));
      const used = new Set();
      let next = clean.map(({ id: wishId, text }) => {
        const existing = wishId !== null && !used.has(wishId) ? byId.get(wishId) : undefined;
        if (existing) {
          used.add(existing.id);
          return { id: existing.id, text, images: existing.images };
        }
        return { id: newWishId(), text, images: [] };
      });
      if (next.length === 0) next = defaultWishes();
      // El deseo por defecto no lleva fotos, aunque antes se hubiera escrito otro texto.
      next = next.map((wish) => (isDefaultWish(wish) ? { ...wish, images: [] } : wish));

      const keptImages = new Set(next.flatMap((wish) => wish.images.map((image) => image.id)));
      const removed = previous.flatMap((wish) => wish.images.map((image) => image.id)).filter((imageId) => !keptImages.has(imageId));

      const result = await save(id, next);
      if (removed.length > 0) await wishImages.deleteWishImages(removed);
      return result;
    },

    /** Agrega una foto a un deseo que ya existe. */
    async addImage(participantId, wishId, image, thumb) {
      const id = validateParticipantId(participantId);
      const targetId = validateItemId(wishId, WISH_NOT_FOUND);
      const valid = validateWishImage(image, thumb);
      const { wishes } = await load(id);

      const wish = wishes.find((item) => item.id === targetId);
      if (!wish) throw new NotFoundError(WISH_NOT_FOUND);
      if (isDefaultWish(wish)) throw new ValidationError(DEFAULT_NO_IMAGES, { field: 'wishId' });
      if (wish.images.length >= IMAGES_PER_WISH_MAX) throw new ConflictError(TOO_MANY_IMAGES);

      const imageId = await wishImages.insertWishImage({
        participantId: id,
        wishId: wish.id,
        data: valid.image,
        createdAt: now(),
      });
      wish.images = [...wish.images, { id: imageId, thumb: valid.thumb }];
      try {
        return await save(id, wishes);
      } catch (error) {
        await wishImages.deleteWishImages([imageId]);
        throw error;
      }
    },

    /** Quita una foto de un deseo. */
    async removeImage(participantId, imageId) {
      const id = validateParticipantId(participantId);
      const targetId = validateItemId(imageId, IMAGE_NOT_FOUND);
      const { wishes } = await load(id);

      const wish = wishes.find((item) => item.images.some((image) => image.id === targetId));
      if (!wish) throw new NotFoundError(IMAGE_NOT_FOUND);
      wish.images = wish.images.filter((image) => image.id !== targetId);

      const result = await save(id, wishes);
      await wishImages.deleteWishImages([targetId]);
      return result;
    },

    /** Imagen en tamaño grande, para verla ampliada. */
    async getImage(imageId) {
      const targetId = validateItemId(imageId, IMAGE_NOT_FOUND);
      const found = await wishImages.findWishImage(targetId);
      if (!found) throw new NotFoundError(IMAGE_NOT_FOUND);
      return { id: found.id, data: found.data };
    },
  };
}
