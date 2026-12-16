import { el } from '../lib/dom.js';
import { getWishImage } from '../api/client.js';

// Las imágenes grandes ya vistas se guardan en memoria para no volver a pedirlas.
const loaded = new Map();

/**
 * Muestra en grande las fotos de un deseo, una a la vez.
 * @param {object} options
 * @param {{ id: string, thumb: string }[]} options.images
 * @param {number} [options.index] Foto con la que empieza.
 * @param {string} options.caption Texto del deseo.
 * @param {(imageId: string) => Promise<boolean>} [options.onRemove] Si se da, aparece «Quitar esta foto».
 */
export function openImageViewer({ images, index = 0, caption, onRemove }) {
  let current = index;
  const titleId = `visor-${Date.now()}`;

  const picture = el('img', { class: 'viewer__image', alt: '' });
  const status = el('p', { class: 'viewer__status', role: 'status', 'aria-live': 'polite' });
  const counter = el('p', { class: 'viewer__counter' });
  const prev = el('button', { type: 'button', class: 'button button--secondary', text: '◀ Anterior' });
  const next = el('button', { type: 'button', class: 'button button--secondary', text: 'Siguiente ▶' });
  const remove = onRemove
    ? el('button', { type: 'button', class: 'button button--danger', text: 'Quitar esta foto' })
    : null;
  const close = el('button', { type: 'button', class: 'button button--primary button--big', text: 'Cerrar' });

  const dialog = el('dialog', { class: 'dialog viewer', 'aria-labelledby': titleId }, [
    el('h2', { id: titleId, class: 'viewer__caption', text: caption }),
    el('div', { class: 'viewer__frame' }, [picture]),
    status,
    images.length > 1 ? el('div', { class: 'viewer__nav' }, [prev, counter, next]) : null,
    el('div', { class: 'dialog__actions' }, [close, remove]),
  ]);

  async function show(position) {
    current = (position + images.length) % images.length;
    const image = images[current];
    counter.textContent = `Foto ${current + 1} de ${images.length}`;
    picture.alt = images.length > 1 ? `${caption} (foto ${current + 1} de ${images.length})` : caption;
    // Mientras llega la grande se ve la miniatura, para que nunca quede vacío.
    picture.src = loaded.get(image.id) ?? image.thumb;
    if (loaded.has(image.id)) {
      status.textContent = '';
      return;
    }
    status.textContent = 'Cargando la foto…';
    try {
      const { image: full } = await getWishImage(image.id);
      loaded.set(image.id, full.data);
      if (images[current]?.id === image.id) picture.src = full.data;
      status.textContent = '';
    } catch (error) {
      if (images[current]?.id === image.id) status.textContent = error.message;
    }
  }

  function finish() {
    dialog.close();
    dialog.remove();
  }

  prev.addEventListener('click', () => show(current - 1));
  next.addEventListener('click', () => show(current + 1));
  close.addEventListener('click', finish);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    finish();
  });
  dialog.addEventListener('keydown', (event) => {
    if (images.length < 2) return;
    if (event.key === 'ArrowLeft') show(current - 1);
    if (event.key === 'ArrowRight') show(current + 1);
  });
  remove?.addEventListener('click', async () => {
    remove.disabled = true;
    const removed = await onRemove(images[current].id);
    if (removed) finish();
    else remove.disabled = false;
  });

  document.body.append(dialog);
  dialog.showModal();
  close.focus();
  show(current);
}

/**
 * Miniaturas de las fotos de un deseo. Al tocar una, se abre en grande.
 * @param {{ text: string, images: { id: string, thumb: string }[] }} wish
 * @param {{ onRemove?: (imageId: string) => Promise<boolean> }} [options]
 */
export function wishThumbs(wish, { onRemove } = {}) {
  if (!wish.images?.length) return null;
  return el(
    'div',
    { class: 'wish-thumbs' },
    wish.images.map((image, index) =>
      el('button', {
        type: 'button',
        class: 'wish-thumb',
        'aria-label': `Ver en grande la foto ${index + 1} de «${wish.text}»`,
        'on:click': () => openImageViewer({ images: wish.images, index, caption: wish.text, onRemove }),
      }, [el('img', { src: image.thumb, alt: '', width: 56, height: 56, loading: 'lazy', decoding: 'async' })]),
    ),
  );
}
