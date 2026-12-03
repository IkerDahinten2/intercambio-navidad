import { el } from '../lib/dom.js';

/**
 * Diálogo de confirmación accesible (usa <dialog> modal).
 * @param {object} options
 * @param {string} options.title
 * @param {string} options.text
 * @param {string} options.confirmLabel
 * @param {string} [options.cancelLabel]
 * @param {boolean} [options.danger] Botón de confirmar en rojo de advertencia.
 * @param {string} [options.typeToConfirm] Si se da, la persona debe escribir este texto para confirmar.
 * @returns {Promise<boolean>}
 */
export function confirmDialog({ title, text, confirmLabel, cancelLabel = 'Cancelar', danger = false, typeToConfirm }) {
  return new Promise((resolve) => {
    const titleId = `dialog-title-${Date.now()}`;
    const input = typeToConfirm
      ? el('input', { type: 'text', id: `${titleId}-input`, autocomplete: 'off', autocapitalize: 'characters' })
      : null;
    const error = el('p', { class: 'save-status', 'data-kind': 'error', role: 'alert' });

    const confirmButton = el('button', {
      type: 'button',
      class: `button button--big ${danger ? 'button--danger-solid' : 'button--primary'}`,
      text: confirmLabel,
    });
    const cancelButton = el('button', { type: 'button', class: 'button button--secondary button--big', text: cancelLabel });

    const dialog = el('dialog', { class: 'dialog', 'aria-labelledby': titleId }, [
      el('h2', { id: titleId, text: title }),
      el('p', { text }),
      input
        ? el('div', {}, [
            el('label', { class: 'field-label', for: input.id, text: `Escribe ${typeToConfirm} para confirmar:` }),
            input,
            error,
          ])
        : null,
      el('div', { class: 'dialog__actions' }, [confirmButton, cancelButton]),
    ]);

    function close(answer) {
      dialog.close();
      dialog.remove();
      resolve(answer);
    }

    confirmButton.addEventListener('click', () => {
      if (input && input.value.trim().toUpperCase() !== typeToConfirm) {
        error.textContent = `Escribe exactamente ${typeToConfirm}.`;
        input.focus();
        return;
      }
      close(true);
    });
    cancelButton.addEventListener('click', () => close(false));
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      close(false);
    });

    document.body.append(dialog);
    dialog.showModal();
    (input ?? cancelButton).focus();
  });
}
