// Ayudas pequeñas para crear elementos sin innerHTML: todo el texto que viene
// del servidor se pone con textContent, así un nombre o deseo nunca se interpreta como HTML.

/**
 * @param {string} tag
 * @param {Record<string, any>} [attrs] class, text, on:evento, y atributos normales.
 * @param {(Node | string | null | false)[]} [children]
 */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on:')) node.addEventListener(key.slice(3), value);
    else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child);
  }
  return node;
}

/** Reemplaza los hijos ignorando null/false (replaceChildren los convertiría en el texto «null»). */
export function setChildren(node, ...children) {
  node.replaceChildren(...children.filter((child) => child !== null && child !== undefined && child !== false));
}

/** Muestra una sola pantalla (section[data-screen]) y lleva el foco a su título. */
export function showScreen(name) {
  for (const screen of document.querySelectorAll('[data-screen]')) {
    screen.hidden = screen.dataset.screen !== name;
  }
  const current = document.querySelector(`[data-screen="${name}"]`);
  const heading = current?.querySelector('h1, h2');
  if (heading) {
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }
  window.scrollTo({ top: 0 });
}

/** Mensaje breve que se anuncia a lectores de pantalla y desaparece solo. */
export function toast(message, { kind = 'ok', ms = 3500 } = {}) {
  const box = document.getElementById('toast');
  if (!box) return;
  box.textContent = message;
  box.dataset.kind = kind;
  box.hidden = false;
  clearTimeout(box._timer);
  box._timer = setTimeout(() => {
    box.hidden = true;
  }, ms);
}

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
