import { el, setChildren } from '../lib/dom.js';
import { avatar, tarjetaParticipante } from '../components/tarjeta-participante.js';
import { wishThumbs } from '../components/visor-imagen.js';
import { confirmDialog } from '../components/dialogo.js';

export const DEFAULT_WISH = 'Te agradeceré lo que sea que salga de tu corazón';
const WISH_MAX_LENGTH = 200;
const WISHES_MAX_COUNT = 20;
const IMAGES_PER_WISH_MAX = 3;

/** Texto y estado del único botón principal, según el sorteo. */
export function primaryAction({ drawn, revealed }) {
  if (!drawn) return { label: 'Esperando a que se abra el sorteo', disabled: true };
  if (!revealed) return { label: 'Sortear', disabled: false };
  return { label: 'Ver quién me tocó', disabled: false };
}

/** Lo que se envía al servidor: cada deseo con su id, para que conserve sus fotos. */
const toPayload = (wishes) => wishes.filter((wish) => wish.text !== DEFAULT_WISH).map(({ id, text }) => ({ id, text }));

/**
 * Pantalla principal de la persona.
 * @param {HTMLElement} container
 * @param {object} props
 * @param {import('../api/client.js').Participant} props.me
 * @param {import('../api/client.js').Participant[]} props.participants
 * @param {boolean} props.drawn
 * @param {boolean} props.revealed
 * @param {(wishes: { id?: string, text: string }[]) => Promise<import('../api/client.js').Wish[]>} props.onSaveWishes Devuelve la lista guardada.
 * @param {(wishId: string, file: File) => Promise<import('../api/client.js').Wish[]>} props.onAddImage
 * @param {(imageId: string) => Promise<import('../api/client.js').Wish[]>} props.onRemoveImage
 * @param {() => void} props.onPrimary
 * @param {() => void} props.onNotMe
 */
export function renderProfile(container, props) {
  const { me, participants, drawn, revealed, onSaveWishes, onAddImage, onRemoveImage, onPrimary, onNotMe } = props;
  let wishes = [...me.wishes];
  let editingId = null;
  let busy = false;

  const wishList = el('ul', { class: 'wishes wishes--editable', 'aria-label': 'Mis deseos' });
  const saveStatus = el('p', { class: 'save-status', role: 'status', 'aria-live': 'polite' });
  const input = el('input', {
    id: 'new-wish',
    type: 'text',
    maxlength: WISH_MAX_LENGTH,
    autocomplete: 'off',
    enterkeyhint: 'done',
    placeholder: 'Por ejemplo: un libro de cocina',
  });
  const addButton = el('button', { type: 'submit', class: 'button button--secondary', text: 'Agregar deseo' });

  function setStatus(text, kind) {
    saveStatus.textContent = text;
    saveStatus.dataset.kind = kind;
  }

  /** Ejecuta un cambio en el servidor, uno a la vez, y vuelve a dibujar la lista. */
  async function persist(action, { working = 'Guardando…', done = 'Guardado ✓' } = {}) {
    if (busy) return false;
    busy = true;
    setStatus(working, 'info');
    addButton.disabled = true;
    try {
      wishes = await action();
      editingId = null;
      setStatus(done, 'ok');
      drawWishes();
      return true;
    } catch (error) {
      setStatus(error.message, 'error');
      return false;
    } finally {
      busy = false;
      addButton.disabled = false;
    }
  }

  const removeImage = (imageId) => persist(() => onRemoveImage(imageId), { done: 'Foto quitada ✓' });

  function viewRow(wish) {
    const isDefault = wish.text === DEFAULT_WISH;
    const full = wish.images.length >= IMAGES_PER_WISH_MAX;
    const fileInput = el('input', {
      type: 'file',
      accept: 'image/*',
      class: 'visually-hidden',
      tabindex: '-1',
      'aria-hidden': 'true',
      'on:change': async (event) => {
        const [file] = event.target.files;
        event.target.value = '';
        if (file) await persist(() => onAddImage(wish.id, file), { working: 'Subiendo la foto…', done: 'Foto agregada ✓' });
      },
    });

    return el('li', { class: 'wish-row' }, [
      el('div', { class: 'wish-row__main' }, [
        el('span', { class: 'wish-row__text', text: wish.text }),
        wishThumbs(wish, { onRemove: removeImage }),
      ]),
      isDefault
        ? null
        : el('div', { class: 'wish-row__actions' }, [
            el('button', {
              type: 'button',
              class: 'button button--small button--ghost',
              text: '✏️ Editar',
              'aria-label': `Editar: ${wish.text}`,
              'on:click': () => {
                editingId = wish.id;
                drawWishes();
              },
            }),
            el('button', {
              type: 'button',
              class: 'button button--small button--ghost',
              text: full ? '📷 Máximo 3 fotos' : '📷 Agregar foto',
              disabled: full,
              'aria-label': full ? `«${wish.text}» ya tiene 3 fotos` : `Agregar una foto a: ${wish.text}`,
              'on:click': () => fileInput.click(),
            }),
            el('button', {
              type: 'button',
              class: 'button button--small button--ghost',
              text: '🗑️ Quitar',
              'aria-label': `Quitar: ${wish.text}`,
              'on:click': async () => {
                const yes = await confirmDialog({
                  title: '¿Quitar este deseo?',
                  text: wish.images.length
                    ? `Se quitará «${wish.text}» junto con sus fotos.`
                    : `Se quitará «${wish.text}».`,
                  confirmLabel: 'Sí, quitar',
                  danger: true,
                });
                if (yes) await persist(() => onSaveWishes(toPayload(wishes.filter((w) => w.id !== wish.id))), { done: 'Deseo quitado ✓' });
              },
            }),
            fileInput,
          ]),
    ]);
  }

  function editRow(wish) {
    const editInput = el('input', {
      type: 'text',
      maxlength: WISH_MAX_LENGTH,
      value: wish.text,
      autocomplete: 'off',
      'aria-label': 'Cambia el texto del deseo',
    });
    const cancel = () => {
      editingId = null;
      drawWishes();
    };
    const form = el('form', {
      class: 'wish-edit',
      'on:submit': async (event) => {
        event.preventDefault();
        const text = editInput.value.trim();
        if (!text) {
          setStatus('El deseo no puede quedar vacío. Usa «Quitar» si ya no lo quieres.', 'error');
          editInput.focus();
          return;
        }
        await persist(() => onSaveWishes(toPayload(wishes.map((w) => (w.id === wish.id ? { ...w, text } : w)))));
      },
      'on:keydown': (event) => {
        if (event.key === 'Escape') cancel();
      },
    }, [
      editInput,
      el('div', { class: 'wish-edit__actions' }, [
        el('button', { type: 'submit', class: 'button button--small button--primary', text: 'Guardar' }),
        el('button', { type: 'button', class: 'button button--small button--secondary', text: 'Cancelar', 'on:click': cancel }),
      ]),
    ]);
    queueMicrotask(() => editInput.focus());
    return el('li', { class: 'wish-row wish-row--editing' }, [form]);
  }

  function drawWishes() {
    wishList.replaceChildren(...wishes.map((wish) => (wish.id === editingId ? editRow(wish) : viewRow(wish))));
  }

  const addForm = el(
    'form',
    {
      class: 'wish-form',
      'on:submit': async (event) => {
        event.preventDefault();
        const text = input.value.trim();
        if (!text) {
          setStatus('Escribe primero lo que te gustaría recibir.', 'error');
          input.focus();
          return;
        }
        const current = toPayload(wishes);
        if (current.length >= WISHES_MAX_COUNT) {
          setStatus(`Puedes guardar como máximo ${WISHES_MAX_COUNT} deseos.`, 'error');
          return;
        }
        if (await persist(() => onSaveWishes([...current, { text }]))) {
          input.value = '';
          input.focus();
        }
      },
    },
    [
      el('label', { for: 'new-wish', class: 'field-label', text: 'Quiero esto:' }),
      el('div', { class: 'wish-form__row' }, [input, addButton]),
    ],
  );

  drawWishes();

  const action = primaryAction({ drawn, revealed });
  const primary = el('button', {
    type: 'button',
    class: 'button button--primary button--big',
    text: action.label,
    disabled: action.disabled,
    'aria-describedby': action.disabled ? 'waiting-help' : null,
    'on:click': onPrimary,
  });

  const others = participants.filter((p) => p.id !== me.id);

  setChildren(container,
    el('div', { class: 'profile-top' }, [
      el('h1', { text: `¡Hola, ${me.name}!` }),
      el('button', { type: 'button', class: 'link-button', text: 'No soy yo', 'on:click': onNotMe }),
    ]),

    el('section', { class: 'card my-card', 'aria-labelledby': 'my-wishes-title' }, [
      el('div', { class: 'person-card__header' }, [
        avatar(me, 'lg'),
        el('h2', { id: 'my-wishes-title', class: 'person-card__name', text: 'Mi lista de deseos' }),
      ]),
      wishList,
      addForm,
      saveStatus,
      el('p', {
        class: 'hint',
        text: drawn
          ? 'Puedes cambiar tu lista cuando quieras: quien te regala verá siempre la más reciente. Con «📷 Agregar foto» muestras exactamente lo que quieres (hasta 3 fotos por deseo).'
          : 'Si no escribes nada, guardaremos: «Te agradeceré lo que sea que salga de tu corazón». Después de agregar un deseo, con «📷 Agregar foto» puedes mostrar exactamente lo que quieres.',
      }),
    ]),

    el('div', { class: 'primary-action' }, [
      primary,
      action.disabled
        ? el('p', {
            id: 'waiting-help',
            class: 'hint hint--center',
            text: 'Cuando quien organiza abra el sorteo, este botón se activará solo.',
          })
        : null,
    ]),

    el('section', { class: 'everyone', 'aria-labelledby': 'everyone-title' }, [
      el('h2', { id: 'everyone-title', text: 'Lo que le gustaría a cada quien' }),
      others.length
        ? el('div', { class: 'card-grid' }, others.map((p) => tarjetaParticipante(p)))
        : el('p', { class: 'notice', text: 'Aún no hay más personas en la lista.' }),
    ]),
  );
}
