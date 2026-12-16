import { el } from '../lib/dom.js';
import { wishThumbs } from './visor-imagen.js';

const PHOTO_PREFIX = 'data:image/jpeg;base64,';

/** Iniciales para cuando la persona no tiene foto. */
function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

/**
 * Foto redonda o círculo con iniciales.
 * @param {{ name: string, photoBase64: string | null }} person
 * @param {'sm' | 'md' | 'lg' | 'xl'} [size]
 */
export function avatar(person, size = 'md') {
  if (typeof person.photoBase64 === 'string' && person.photoBase64.startsWith(PHOTO_PREFIX)) {
    return el('img', {
      class: `avatar avatar--${size}`,
      src: person.photoBase64,
      alt: '',
      width: 200,
      height: 200,
      loading: 'lazy',
      decoding: 'async',
    });
  }
  return el('span', { class: `avatar avatar--${size} avatar--initials`, 'aria-hidden': 'true', text: initials(person.name) });
}

/**
 * Lista de deseos con viñetas de regalo y, si tienen fotos, sus miniaturas.
 * @param {{ id: string, text: string, images: { id: string, thumb: string }[] }[]} wishes
 */
export function listaDeseos(wishes, { label } = {}) {
  return el(
    'ul',
    { class: 'wishes', 'aria-label': label },
    wishes.map((wish) => el('li', {}, [el('span', { class: 'wish-text', text: wish.text }), wishThumbs(wish)])),
  );
}

/**
 * Tarjeta con foto, nombre y deseos.
 * @param {{ name: string, photoBase64: string | null, wishes: { id: string, text: string, images: object[] }[] }} person
 * @param {{ headingLevel?: 2 | 3, size?: 'sm' | 'md' | 'lg', highlight?: boolean }} [options]
 */
export function tarjetaParticipante(person, { headingLevel = 3, size = 'md', highlight = false } = {}) {
  return el('article', { class: `card person-card${highlight ? ' person-card--highlight' : ''}` }, [
    el('div', { class: 'person-card__header' }, [
      avatar(person, size),
      el(`h${headingLevel}`, { class: 'person-card__name', text: person.name }),
    ]),
    el('p', { class: 'person-card__label', text: 'Le gustaría:' }),
    listaDeseos(person.wishes, { label: `Deseos de ${person.name}` }),
  ]);
}
