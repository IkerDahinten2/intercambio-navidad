import { el } from '../lib/dom.js';
import { avatar } from '../components/tarjeta-participante.js';

/**
 * Pantalla «¿Quién eres?»: un botón grande por persona.
 * @param {HTMLElement} container
 * @param {{ participants: { id: string, name: string, photoBase64: string | null }[], onPick: (id: string) => void }} props
 */
export function renderHome(container, { participants, onPick }) {
  container.replaceChildren();

  if (participants.length === 0) {
    container.append(
      el('p', {
        class: 'notice',
        text: 'Todavía no hay nadie en la lista. Pídele a quien organiza que agregue a la familia.',
      }),
    );
    return;
  }

  const list = el(
    'ul',
    { class: 'picker' },
    participants.map((person) =>
      el('li', {}, [
        el('button', { type: 'button', class: 'picker__button', 'on:click': () => onPick(person.id) }, [
          avatar(person, 'md'),
          el('span', { class: 'picker__name', text: person.name }),
        ]),
      ]),
    ),
  );
  container.append(list);
}
