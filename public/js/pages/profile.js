import { el, setChildren } from '../lib/dom.js';
import { avatar, tarjetaParticipante } from '../components/tarjeta-participante.js';

export const DEFAULT_WISH = 'Te agradeceré lo que sea que salga de tu corazón';
const WISH_MAX_LENGTH = 200;
const WISHES_MAX_COUNT = 20;

/** Texto y estado del único botón principal, según el sorteo. */
export function primaryAction({ drawn, revealed }) {
  if (!drawn) return { label: 'Esperando a que se abra el sorteo', disabled: true };
  if (!revealed) return { label: 'Sortear', disabled: false };
  return { label: 'Ver quién me tocó', disabled: false };
}

/**
 * Pantalla principal de la persona.
 * @param {HTMLElement} container
 * @param {object} props
 * @param {{ id: string, name: string, photoBase64: string | null, wishes: string[] }} props.me
 * @param {{ id: string, name: string, photoBase64: string | null, wishes: string[] }[]} props.participants
 * @param {boolean} props.drawn
 * @param {boolean} props.revealed
 * @param {(wishes: string[]) => Promise<string[]>} props.onSaveWishes Devuelve la lista guardada.
 * @param {() => void} props.onPrimary
 * @param {() => void} props.onNotMe
 */
export function renderProfile(container, props) {
  const { me, participants, drawn, revealed, onSaveWishes, onPrimary, onNotMe } = props;
  let wishes = [...me.wishes];
  let saving = false;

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

  async function persist(next) {
    if (saving) return;
    saving = true;
    saveStatus.textContent = 'Guardando…';
    saveStatus.dataset.kind = 'info';
    addButton.disabled = true;
    try {
      wishes = await onSaveWishes(next);
      saveStatus.textContent = 'Guardado ✓';
      saveStatus.dataset.kind = 'ok';
      drawWishes();
      return true;
    } catch (error) {
      saveStatus.textContent = error.message;
      saveStatus.dataset.kind = 'error';
      return false;
    } finally {
      saving = false;
      addButton.disabled = false;
    }
  }

  function drawWishes() {
    // Después del sorteo solo se agrega: no se muestra «Quitar».
    const editable = !drawn;
    wishList.replaceChildren(
      ...wishes.map((wish, index) =>
        el('li', { class: 'wish-row' }, [
          el('span', { class: 'wish-row__text', text: wish }),
          editable && wish !== DEFAULT_WISH
            ? el('button', {
                type: 'button',
                class: 'button button--small button--ghost',
                text: 'Quitar',
                'aria-label': `Quitar: ${wish}`,
                'on:click': () => persist(wishes.filter((_, i) => i !== index)),
              })
            : null,
        ]),
      ),
    );
  }

  const addForm = el(
    'form',
    {
      class: 'wish-form',
      'on:submit': async (event) => {
        event.preventDefault();
        const text = input.value.trim();
        if (!text) {
          saveStatus.textContent = 'Escribe primero lo que te gustaría recibir.';
          saveStatus.dataset.kind = 'error';
          input.focus();
          return;
        }
        const current = wishes.filter((wish) => wish !== DEFAULT_WISH);
        if (current.length >= WISHES_MAX_COUNT) {
          saveStatus.textContent = `Puedes guardar como máximo ${WISHES_MAX_COUNT} deseos.`;
          saveStatus.dataset.kind = 'error';
          return;
        }
        if (await persist([...current, text])) {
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
          ? 'El sorteo ya se hizo: puedes agregar más deseos, pero los que ya tenías se quedan, porque alguien puede estar buscándolos.'
          : 'Si no escribes nada, guardaremos: «Te agradeceré lo que sea que salga de tu corazón».',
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
