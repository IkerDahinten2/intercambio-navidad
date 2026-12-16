import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ConflictError, NotFoundError, ValidationError } from '../../src/domain/errors.js';
import { DEFAULT_WISH, IMAGES_PER_WISH_MAX, PHOTO_PREFIX } from '../../src/domain/validators.js';
import { setup, seed, ADMIN } from './helpers.js';

const IMAGE = `${PHOTO_PREFIX}${'A'.repeat(400)}`;
const THUMB = `${PHOTO_PREFIX}${'B'.repeat(40)}`;
const texts = (participant) => participant.wishes.map((wish) => wish.text);

describe('wishService: deseos', () => {
  it('guarda los deseos con id e imágenes vacías', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    const updated = await s.wishes.updateWishes(id, ['Un libro', '  Bufanda  ']);
    assert.deepEqual(texts(updated), ['Un libro', 'Bufanda']);
    for (const wish of updated.wishes) {
      assert.match(wish.id, /^[0-9a-f]{16}$/);
      assert.deepEqual(wish.images, []);
    }
  });

  it('una persona nueva empieza con el deseo por defecto', async () => {
    const s = setup();
    const [id] = await seed(s, 1);
    const [participant] = (await s.participants.listForPublic()).participants;
    assert.equal(participant.id, id);
    assert.deepEqual(texts(participant), [DEFAULT_WISH]);
  });

  it('sin deseos guarda el texto por defecto', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    assert.deepEqual(texts(await s.wishes.updateWishes(id, [])), [DEFAULT_WISH]);
  });

  it('después de sortear se pueden agregar, editar y quitar deseos', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    const first = await s.wishes.updateWishes(id, ['Un libro', 'Una bufanda']);
    await s.draw.openDraw(ADMIN);
    const [libro, bufanda] = first.wishes;

    const edited = await s.wishes.updateWishes(id, [{ id: libro.id, text: 'Un libro de cocina' }, { id: bufanda.id, text: bufanda.text }, 'Chocolates']);
    assert.deepEqual(texts(edited), ['Un libro de cocina', 'Una bufanda', 'Chocolates']);
    assert.equal(edited.wishes[0].id, libro.id, 'editar conserva el id');

    const removed = await s.wishes.updateWishes(id, [{ id: bufanda.id, text: bufanda.text }]);
    assert.deepEqual(texts(removed), ['Una bufanda']);
    assert.equal((await s.repos.events.getEvent()).status, 'sorteado', 'el sorteo no cambia');
  });

  it('quien revela ve los deseos cambiados después del sorteo', async () => {
    const s = setup();
    const ids = await seed(s, 3);
    await s.draw.openDraw(ADMIN);
    const { receiverId } = await s.repos.assignments.findAssignmentByGiver(ids[0]);
    await s.wishes.updateWishes(receiverId, ['Chocolates']);
    const { receiver } = await s.reveal.reveal(ids[0]);
    assert.deepEqual(texts(receiver), ['Chocolates']);
  });

  it('un id desconocido o repetido se trata como deseo nuevo', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    const { wishes: [libro] } = await s.wishes.updateWishes(id, ['Un libro']);
    const updated = await s.wishes.updateWishes(id, [{ id: libro.id, text: 'A' }, { id: libro.id, text: 'B' }, { id: 'inventado', text: 'C' }]);
    assert.equal(updated.wishes[0].id, libro.id);
    assert.equal(new Set(updated.wishes.map((wish) => wish.id)).size, 3);
  });

  it('lee los deseos guardados como texto (formato anterior) sin cambiarlos', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    await s.repos.participants.saveWishes(id, ['Un libro', 'Calcetines']);
    const before = await s.repos.participants.findParticipantById(id);
    const [participant] = (await s.participants.listForPublic()).participants;
    assert.deepEqual(participant.wishes, [
      { id: 'legacy0', text: 'Un libro', images: [] },
      { id: 'legacy1', text: 'Calcetines', images: [] },
    ]);
    assert.deepEqual(await s.repos.participants.findParticipantById(id), before, 'leer no reescribe la base');

    const updated = await s.wishes.updateWishes(id, [{ id: 'legacy1', text: 'Calcetines rojos' }]);
    assert.deepEqual(texts(updated), ['Calcetines rojos']);
  });

  it('rechaza personas que no existen y datos inválidos', async () => {
    const s = setup();
    await seed(s, 3);
    await assert.rejects(s.wishes.updateWishes('no-existe', ['x']), NotFoundError);
    await assert.rejects(s.wishes.updateWishes(undefined, ['x']), ValidationError);
    const [id] = (await s.participants.listForPublic()).participants.map((p) => p.id);
    await assert.rejects(s.wishes.updateWishes(id, 'no es lista'), ValidationError);
  });
});

describe('wishService: imágenes', () => {
  async function withWish(s) {
    const [id] = await seed(s, 3);
    const { wishes: [wish] } = await s.wishes.updateWishes(id, ['Unos tenis']);
    return { id, wish };
  }

  it('agrega una imagen: la miniatura va en la lista y la grande aparte', async () => {
    const s = setup();
    const { id, wish } = await withWish(s);
    const updated = await s.wishes.addImage(id, wish.id, IMAGE, THUMB);
    const [image] = updated.wishes[0].images;
    assert.equal(image.thumb, THUMB);
    assert.equal(JSON.stringify(updated).includes(IMAGE), false, 'la lista no lleva la imagen grande');
    assert.deepEqual(await s.wishes.getImage(image.id), { id: image.id, data: IMAGE });
  });

  it(`acepta hasta ${IMAGES_PER_WISH_MAX} imágenes por deseo`, async () => {
    const s = setup();
    const { id, wish } = await withWish(s);
    for (let i = 0; i < IMAGES_PER_WISH_MAX; i += 1) await s.wishes.addImage(id, wish.id, IMAGE, THUMB);
    await assert.rejects(s.wishes.addImage(id, wish.id, IMAGE, THUMB), ConflictError);
    assert.equal(s.repos.wishImages.count(), IMAGES_PER_WISH_MAX);
  });

  it('se pueden agregar imágenes después del sorteo a deseos que ya existían', async () => {
    const s = setup();
    const { id, wish } = await withWish(s);
    await s.draw.openDraw(ADMIN);
    const updated = await s.wishes.addImage(id, wish.id, IMAGE, THUMB);
    assert.equal(updated.wishes[0].images.length, 1);
  });

  it('editar el texto conserva las imágenes; quitar el deseo las borra', async () => {
    const s = setup();
    const { id, wish } = await withWish(s);
    await s.wishes.addImage(id, wish.id, IMAGE, THUMB);
    const edited = await s.wishes.updateWishes(id, [{ id: wish.id, text: 'Unos tenis blancos' }, 'Otra cosa']);
    assert.equal(edited.wishes[0].images.length, 1);
    assert.equal(s.repos.wishImages.count(), 1);

    await s.wishes.updateWishes(id, [{ id: edited.wishes[1].id, text: 'Otra cosa' }]);
    assert.equal(s.repos.wishImages.count(), 0);
  });

  it('quita una imagen', async () => {
    const s = setup();
    const { id, wish } = await withWish(s);
    const withImage = await s.wishes.addImage(id, wish.id, IMAGE, THUMB);
    const [image] = withImage.wishes[0].images;
    const updated = await s.wishes.removeImage(id, image.id);
    assert.deepEqual(updated.wishes[0].images, []);
    await assert.rejects(s.wishes.getImage(image.id), NotFoundError);
    await assert.rejects(s.wishes.removeImage(id, image.id), NotFoundError);
  });

  it('no deja quitar imágenes de otra persona', async () => {
    const s = setup();
    const { id, wish } = await withWish(s);
    const [, otherId] = (await s.participants.listForPublic()).participants.map((p) => p.id);
    const [image] = (await s.wishes.addImage(id, wish.id, IMAGE, THUMB)).wishes[0].images;
    await assert.rejects(s.wishes.removeImage(otherId, image.id), NotFoundError);
    assert.equal(s.repos.wishImages.count(), 1);
  });

  it('el deseo por defecto no lleva imágenes', async () => {
    const s = setup();
    const [id] = await seed(s, 3);
    const [participant] = (await s.participants.listForPublic()).participants;
    await assert.rejects(s.wishes.addImage(id, participant.wishes[0].id, IMAGE, THUMB), ValidationError);
  });

  it('rechaza imágenes inválidas o deseos que no existen', async () => {
    const s = setup();
    const { id, wish } = await withWish(s);
    await assert.rejects(s.wishes.addImage(id, wish.id, 'data:image/png;base64,AAAA', THUMB), ValidationError);
    await assert.rejects(s.wishes.addImage(id, wish.id, IMAGE, undefined), ValidationError);
    await assert.rejects(s.wishes.addImage(id, 'no-existe', IMAGE, THUMB), NotFoundError);
    assert.equal(s.repos.wishImages.count(), 0);
  });

  it('eliminar a una persona borra sus imágenes', async () => {
    const s = setup();
    const { id, wish } = await withWish(s);
    await s.wishes.addImage(id, wish.id, IMAGE, THUMB);
    await s.participants.deleteParticipant(ADMIN, id);
    assert.equal(s.repos.wishImages.count(), 0);
  });
});
