import { el, setChildren } from '../lib/dom.js';
import { avatar, listaDeseos } from '../components/tarjeta-participante.js';

/**
 * Pregunta «¿Eres tú, [nombre]?» cada vez, antes de mostrar el resultado.
 * @param {string} name
 * @returns {Promise<boolean>}
 */
export function askIdentity(name) {
  const dialog = document.getElementById('confirm-dialog');
  dialog.querySelector('[data-name]').textContent = name;
  dialog.querySelectorAll('[data-name-again]').forEach((node) => {
    node.textContent = name;
  });

  return new Promise((resolve) => {
    const yes = dialog.querySelector('[data-answer="yes"]');
    const no = dialog.querySelector('[data-answer="no"]');

    function finish(answer) {
      yes.removeEventListener('click', onYes);
      no.removeEventListener('click', onNo);
      dialog.removeEventListener('cancel', onCancel);
      dialog.close();
      resolve(answer);
    }
    const onYes = () => finish(true);
    const onNo = () => finish(false);
    const onCancel = (event) => {
      event.preventDefault();
      finish(false);
    };

    yes.addEventListener('click', onYes);
    no.addEventListener('click', onNo);
    dialog.addEventListener('cancel', onCancel);
    dialog.showModal();
    // Foco en «No, volver»: si alguien toca por accidente, no se revela nada.
    no.focus();
  });
}

/**
 * Muestra a quién le toca regalar.
 * @param {HTMLElement} container
 * @param {{ receiver: { name: string, photoBase64: string | null, wishes: import("../api/client.js").Wish[] }, onBack: () => void }} props
 */
export function renderResult(container, { receiver, onBack }) {
  setChildren(container,
    el('h1', { class: 'result-title', text: '¡Te tocó regalarle a…!' }),
    // Foto grande y nombre en una placa, para que se vea bien de lejos.
    el('section', { class: 'spotlight', 'aria-labelledby': 'result-name' }, [
      el('div', { class: 'spotlight__rays', 'aria-hidden': 'true' }),
      el('div', { class: 'spotlight__photo' }, [avatar(receiver, 'xl')]),
      el('h2', {
        id: 'result-name',
        class: `spotlight__name${receiver.name.length > 14 ? ' spotlight__name--long' : ''}`,
        text: receiver.name,
      }),
    ]),
    el('article', { class: 'card person-card person-card--highlight' }, [
      el('p', { class: 'person-card__label', text: `A ${receiver.name} le gustaría:` }),
      listaDeseos(receiver.wishes, { label: `Deseos de ${receiver.name}` }),
    ]),
    el('p', { class: 'hint hint--center', text: 'Guarda el secreto 🤫. Puedes volver a verlo cuando quieras.' }),
    el('div', { class: 'primary-action' }, [
      el('button', { type: 'button', class: 'button button--primary button--big', text: 'Volver a mi lista', 'on:click': onBack }),
    ]),
  );
}
