// Punto de entrada de admin.html: clave, participantes, abrir, ver y reiniciar el sorteo.

import * as api from '../api/client.js';
import { el, setChildren, showScreen, toast } from '../lib/dom.js';
import { resizePhoto } from '../lib/foto.js';
import { avatar } from '../components/tarjeta-participante.js';
import { confirmDialog } from '../components/dialogo.js';
import { wishThumbs } from '../components/visor-imagen.js';

const DEFAULT_WISH = 'Te agradeceré lo que sea que salga de tu corazón';

/** Deseos de una persona con botones para quitar deseos y fotos (en cualquier momento). */
function adminWishes(person) {
  const own = person.wishes.filter((wish) => wish.text !== DEFAULT_WISH);
  if (own.length === 0) return el('p', { class: 'hint', text: 'Todavía no ha escrito deseos.' });

  const removeImage = (imageId) => run(() => api.deleteWishImage(person.id, imageId), 'Foto quitada');

  return el(
    'ul',
    { class: 'wishes wishes--editable admin-wishes', 'aria-label': `Deseos de ${person.name}` },
    own.map((wish) =>
      el('li', { class: 'wish-row' }, [
        el('div', { class: 'wish-row__main' }, [
          el('span', { class: 'wish-row__text', text: wish.text }),
          wishThumbs(wish, { onRemove: removeImage }),
        ]),
        el('div', { class: 'wish-row__actions' }, [
          el('button', {
            type: 'button',
            class: 'button button--small button--danger',
            text: 'Quitar deseo',
            'aria-label': `Quitar el deseo «${wish.text}» de ${person.name}`,
            'on:click': async () => {
              const yes = await confirmDialog({
                title: '¿Quitar este deseo?',
                text: `Se quitará «${wish.text}» de la lista de ${person.name}${wish.images.length ? ', junto con sus fotos' : ''}.`,
                confirmLabel: 'Sí, quitar',
                danger: true,
              });
              if (!yes) return;
              const rest = own.filter((item) => item.id !== wish.id).map(({ id, text }) => ({ id, text }));
              await run(() => api.saveWishes(person.id, rest), 'Deseo quitado');
            },
          }),
        ]),
      ]),
    ),
  );
}

const RESET_WORD = 'REINICIAR';

const loginForm = document.getElementById('login-form');
const loginInput = document.getElementById('admin-key');
const loginError = document.getElementById('login-error');
const panel = document.getElementById('panel-content');
const errorMessage = document.getElementById('error-message');
document.getElementById('retry-button').addEventListener('click', () => loadPanel());

function showError(message) {
  errorMessage.textContent = message;
  showScreen('error');
}

function logout() {
  api.setAdminKey(null);
  loginInput.value = '';
  showScreen('login');
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const key = loginInput.value.trim();
  if (!key) {
    loginError.textContent = 'Escribe la clave de administración.';
    loginInput.focus();
    return;
  }
  api.setAdminKey(key);
  loginError.textContent = '';
  await loadPanel({ fromLogin: true });
});

async function loadPanel({ fromLogin = false } = {}) {
  showScreen('loading');
  try {
    const [assignments, people] = await Promise.all([api.getAssignments(), api.getParticipants()]);
    renderPanel(people.participants, assignments);
    showScreen('panel');
  } catch (error) {
    if (error.status === 401) {
      api.setAdminKey(null);
      showScreen('login');
      loginError.textContent = fromLogin ? error.message : 'Vuelve a escribir la clave.';
      loginInput.focus();
      return;
    }
    showError(error.message);
  }
}

/** Ejecuta una acción con aviso de éxito o de error y recarga el panel. */
async function run(action, successMessage) {
  try {
    await action();
    toast(successMessage);
    await loadPanel();
    return true;
  } catch (error) {
    if (error.status === 401) {
      logout();
      loginError.textContent = 'La sesión se cerró. Vuelve a escribir la clave.';
      return false;
    }
    toast(error.message, { kind: 'error', ms: 6000 });
    return false;
  }
}

// ——— Formulario de persona (agregar o editar) ———

function personForm({ person = null, onDone }) {
  const editing = Boolean(person);
  const prefix = editing ? `edit-${person.id}` : 'new';
  let photo = editing ? person.photoBase64 : null;
  let photoChanged = false;

  const nameInput = el('input', {
    id: `${prefix}-name`,
    type: 'text',
    maxlength: 40,
    required: true,
    autocomplete: 'off',
    value: person?.name ?? '',
  });
  const fileInput = el('input', { id: `${prefix}-photo`, type: 'file', accept: 'image/*' });
  const preview = el('div', { class: 'photo-preview' });
  const status = el('p', { class: 'save-status', role: 'status', 'aria-live': 'polite' });

  function drawPreview() {
    const name = nameInput.value.trim() || '?';
    setChildren(preview, 
      avatar({ name, photoBase64: photo }, 'lg'),
      photo
        ? el('button', {
            type: 'button',
            class: 'button button--small button--ghost',
            text: 'Quitar foto',
            'on:click': () => {
              photo = null;
              photoChanged = true;
              fileInput.value = '';
              drawPreview();
            },
          })
        : null,
    );
  }

  fileInput.addEventListener('change', async () => {
    const [file] = fileInput.files;
    if (!file) return;
    status.textContent = 'Preparando la foto…';
    status.dataset.kind = 'info';
    try {
      photo = await resizePhoto(file);
      photoChanged = true;
      status.textContent = '';
      drawPreview();
    } catch (error) {
      status.textContent = error.message;
      status.dataset.kind = 'error';
      fileInput.value = '';
    }
  });

  const submit = el('button', {
    type: 'submit',
    class: 'button button--secondary',
    text: editing ? 'Guardar cambios' : 'Agregar persona',
  });

  const form = el(
    'form',
    {
      class: 'person-form',
      'on:submit': async (event) => {
        event.preventDefault();
        const name = nameInput.value.trim();
        if (!name) {
          status.textContent = 'Escribe el nombre.';
          status.dataset.kind = 'error';
          nameInput.focus();
          return;
        }
        submit.disabled = true;
        const data = { name };
        if (!editing || photoChanged) data.photoBase64 = photo;
        const ok = await run(
          () => (editing ? api.updateParticipant(person.id, data) : api.createParticipant(data)),
          editing ? 'Cambios guardados ✓' : `${name} se agregó a la lista ✓`,
        );
        submit.disabled = false;
        if (ok) onDone?.();
      },
    },
    [
      el('label', { class: 'field-label', for: nameInput.id, text: 'Nombre (máximo 40 letras)' }),
      nameInput,
      el('label', { class: 'field-label', for: fileInput.id, text: 'Foto (opcional)' }),
      fileInput,
      preview,
      status,
      el('div', { class: 'form-actions' }, [
        submit,
        editing
          ? el('button', { type: 'button', class: 'button button--ghost', text: 'Cancelar', 'on:click': () => onDone?.() })
          : null,
      ]),
    ],
  );
  nameInput.addEventListener('input', () => {
    if (!photo) drawPreview();
  });
  drawPreview();
  return form;
}

// ——— Panel ———

function renderPanel(participants, { status, assignments }) {
  const open = status === 'abierto';

  const peopleList = el(
    'ul',
    { class: 'admin-list' },
    participants.map((person) => {
      const row = el('li', { class: 'admin-row' });
      const view = () =>
        setChildren(row, 
          el('div', { class: 'admin-row__info' }, [
            avatar(person, 'sm'),
            el('span', { class: 'admin-row__name', text: person.name }),
          ]),
          el('details', { class: 'admin-row__wishes' }, [
            el('summary', { text: `Ver deseos (${person.wishes.filter((w) => w.text !== DEFAULT_WISH).length})` }),
            adminWishes(person),
          ]),
          open
            ? el('div', { class: 'admin-row__actions' }, [
                el('button', {
                  type: 'button',
                  class: 'button button--small button--secondary',
                  text: 'Editar',
                  'aria-label': `Editar a ${person.name}`,
                  'on:click': () => row.replaceChildren(personForm({ person, onDone: view })),
                }),
                el('button', {
                  type: 'button',
                  class: 'button button--small button--danger',
                  text: 'Eliminar',
                  'aria-label': `Eliminar a ${person.name}`,
                  'on:click': async () => {
                    const yes = await confirmDialog({
                      title: `¿Eliminar a ${person.name}?`,
                      text: 'Se borrarán su foto y su lista de deseos.',
                      confirmLabel: 'Sí, eliminar',
                      danger: true,
                    });
                    if (yes) await run(() => api.deleteParticipant(person.id), `${person.name} se eliminó`);
                  },
                }),
              ])
            : null,
        );
      view();
      return row;
    }),
  );

  const drawSection = open
    ? el('section', { class: 'card', 'aria-labelledby': 'draw-title' }, [
        el('h2', { id: 'draw-title', text: 'Sorteo' }),
        el('p', {
          text:
            participants.length >= 3
              ? `Hay ${participants.length} personas. Al abrir el sorteo se arma un solo círculo: ya no se podrán cambiar participantes (los deseos y sus fotos sí).`
              : `Se necesitan al menos 3 personas. Ahora hay ${participants.length}.`,
        }),
        el('button', {
          type: 'button',
          class: 'button button--primary button--big',
          text: 'Abrir sorteo',
          disabled: participants.length < 3,
          'on:click': async (event) => {
            const yes = await confirmDialog({
              title: '¿Abrir el sorteo?',
              text: `Se sortearán las ${participants.length} personas. Después ya no se podrán cambiar participantes; cada quien podrá seguir agregando deseos, pero no quitarlos.`,
              confirmLabel: 'Sí, abrir el sorteo',
            });
            if (!yes) return;
            event.target.disabled = true;
            const ok = await run(() => api.openDraw(), '¡Sorteo abierto! 🎄');
            if (!ok) event.target.disabled = false;
          },
        }),
      ])
    : el('section', { class: 'card', 'aria-labelledby': 'draw-title' }, [
        el('h2', { id: 'draw-title', text: 'Resultado del sorteo' }),
        el('p', {
          class: 'hint',
          text: `${assignments.filter((a) => a.revealedAt).length} de ${assignments.length} personas ya vieron a quién les tocó.`,
        }),
        el('div', { class: 'table-wrap' }, [
          el('table', { class: 'assignments' }, [
            el('caption', { class: 'visually-hidden', text: 'Quién le regala a quién' }),
            el('thead', {}, [
              el('tr', {}, [
                el('th', { scope: 'col', text: 'Quién regala' }),
                el('th', { scope: 'col', text: 'A quién' }),
                el('th', { scope: 'col', text: '¿Ya lo vio?' }),
              ]),
            ]),
            el(
              'tbody',
              {},
              assignments.map((a) =>
                el('tr', {}, [
                  el('td', { text: a.giver.name }),
                  el('td', { text: a.receiver.name }),
                  el('td', { text: a.revealedAt ? 'Sí ✓' : 'Todavía no' }),
                ]),
              ),
            ),
          ]),
        ]),
        el('h3', { class: 'danger-title', text: 'Corregir un error' }),
        el('p', {
          class: 'hint',
          text: 'Reiniciar borra este resultado y vuelve a abrir la lista. Úsalo solo si hubo un error.',
        }),
        el('button', {
          type: 'button',
          class: 'button button--danger',
          text: 'Reiniciar sorteo',
          'on:click': async () => {
            const first = await confirmDialog({
              title: '¿Reiniciar el sorteo?',
              text: 'Se borrará quién le regala a quién, también para quienes ya lo vieron.',
              confirmLabel: 'Sí, quiero reiniciar',
              danger: true,
            });
            if (!first) return;
            const second = await confirmDialog({
              title: 'Confirma por segunda vez',
              text: 'Esta acción no se puede deshacer.',
              confirmLabel: 'Reiniciar ahora',
              danger: true,
              typeToConfirm: RESET_WORD,
            });
            if (second) await run(() => api.resetDraw(RESET_WORD), 'Sorteo reiniciado. La lista está abierta otra vez.');
          },
        }),
      ]);

  setChildren(panel, 
    el('div', { class: 'profile-top' }, [
      el('h1', { text: 'Panel de administración' }),
      el('button', { type: 'button', class: 'link-button', text: 'Salir', 'on:click': logout }),
    ]),
    el('p', {
      class: `status-pill status-pill--${open ? 'open' : 'drawn'}`,
      text: open ? 'Estado: lista abierta' : 'Estado: sorteo hecho',
    }),
    drawSection,
    el('section', { class: 'card', 'aria-labelledby': 'people-title' }, [
      el('h2', { id: 'people-title', text: `Participantes (${participants.length})` }),
      participants.length ? peopleList : el('p', { class: 'hint', text: 'Todavía no hay nadie. Agrega a la primera persona.' }),
      open
        ? el('div', { class: 'add-person' }, [
            el('h3', { text: 'Agregar persona' }),
            personForm({}),
          ])
        : el('p', { class: 'hint', text: 'Para cambiar participantes, primero reinicia el sorteo.' }),
    ]),
  );
}

// ——— Inicio ———
if (api.getAdminKey()) loadPanel();
else showScreen('login');
