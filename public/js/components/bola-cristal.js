import { el } from '../lib/dom.js';
import { avatar } from './tarjeta-participante.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
export const FIRST_TIME_MS = 5000;
export const REPEAT_MS = 2000;
const FLAKES = 38;

function svg(tag, attrs = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  node.append(...children);
  return node;
}

/** Globo de nieve en SVG: cristal, pino, casita, base dorada y copos dentro del cristal. */
function globeSvg() {
  const flakes = Array.from({ length: FLAKES }, (_, i) => {
    const r = 1.6 + Math.random() * 2.6;
    return svg('circle', {
      class: 'globe__flake',
      cx: (40 + Math.random() * 120).toFixed(1),
      cy: (30 + Math.random() * 120).toFixed(1),
      r: r.toFixed(1),
      style: `--d:${(-Math.random() * 3).toFixed(2)}s; --s:${(2.2 + Math.random() * 1.8).toFixed(2)}s; --x:${(Math.random() * 16 - 8).toFixed(1)}px; animation-delay: var(--d)`,
    });
  });

  return svg('svg', { class: 'globe__svg', viewBox: '0 0 200 240', role: 'img', 'aria-label': 'Bola de cristal navideña con nieve' }, [
    svg('defs', {}, [
      svg('radialGradient', { id: 'glass', cx: '38%', cy: '32%', r: '75%' }, [
        svg('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.95' }),
        svg('stop', { offset: '45%', 'stop-color': '#d8eef6', 'stop-opacity': '0.75' }),
        svg('stop', { offset: '100%', 'stop-color': '#7fb3c9', 'stop-opacity': '0.85' }),
      ]),
      svg('linearGradient', { id: 'base', x1: '0', x2: '0', y1: '0', y2: '1' }, [
        svg('stop', { offset: '0%', 'stop-color': '#ecc969' }),
        svg('stop', { offset: '55%', 'stop-color': '#c9961a' }),
        svg('stop', { offset: '100%', 'stop-color': '#8a640c' }),
      ]),
      svg('radialGradient', { id: 'glow', cx: '50%', cy: '50%', r: '50%' }, [
        svg('stop', { offset: '0%', 'stop-color': '#fff6c9', 'stop-opacity': '1' }),
        svg('stop', { offset: '100%', 'stop-color': '#ecc969', 'stop-opacity': '0' }),
      ]),
      svg('clipPath', { id: 'inside' }, [svg('circle', { cx: 100, cy: 95, r: 80 })]),
    ]),
    svg('circle', { class: 'globe__halo', cx: 100, cy: 95, r: 98, fill: 'url(#glow)' }),
    svg('g', { 'clip-path': 'url(#inside)' }, [
      svg('circle', { cx: 100, cy: 95, r: 80, fill: 'url(#glass)' }),
      svg('ellipse', { cx: 100, cy: 160, rx: 85, ry: 26, fill: '#ffffff' }),
      // Pino
      svg('polygon', { points: '62,140 82,100 102,140', fill: '#10512f' }),
      svg('polygon', { points: '66,118 82,84 98,118', fill: '#146c43' }),
      svg('rect', { x: 78, y: 140, width: 8, height: 10, fill: '#6b4423' }),
      svg('circle', { cx: 82, cy: 82, r: 4, fill: '#ecc969' }),
      // Casita
      svg('rect', { x: 110, y: 122, width: 36, height: 28, fill: '#a5111d' }),
      svg('polygon', { points: '106,124 128,104 150,124', fill: '#ffffff' }),
      svg('rect', { x: 123, y: 134, width: 10, height: 16, fill: '#ecc969' }),
      svg('g', { class: 'globe__snow' }, flakes),
      svg('circle', { class: 'globe__light', cx: 100, cy: 95, r: 80, fill: 'url(#glow)' }),
    ]),
    // Brillo del cristal y borde
    svg('path', { d: 'M52 62 A58 58 0 0 1 96 34', stroke: '#ffffff', 'stroke-width': 7, 'stroke-linecap': 'round', fill: 'none', opacity: 0.8 }),
    svg('circle', { cx: 100, cy: 95, r: 80, fill: 'none', stroke: '#ffffff', 'stroke-width': 3, opacity: 0.9 }),
    // Base
    svg('path', { d: 'M40 168 Q100 186 160 168 L172 214 Q100 232 28 214 Z', fill: 'url(#base)' }),
    svg('rect', { x: 34, y: 196, width: 132, height: 7, rx: 3, fill: '#a5111d', opacity: 0.85 }),
  ]);
}

/**
 * Muestra la bola de cristal: se agita, cae nieve, se ilumina y aparece la persona.
 * @param {HTMLElement} container
 * @param {{ receiver: { name: string, photoBase64: string | null }, firstTime: boolean }} props
 * @returns {Promise<void>} Se resuelve al terminar o al pulsar «Saltar animación».
 */
export function playBolaCristal(container, { receiver, firstTime }) {
  const duration = firstTime ? FIRST_TIME_MS : REPEAT_MS;

  return new Promise((resolve) => {
    let finished = false;
    let timer;
    let titleTimer;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      clearTimeout(titleTimer);
      resolve();
    };

    const title = el('h1', { class: 'globe__title', text: firstTime ? 'Agitando la bola de cristal…' : 'Tu resultado…' });
    const stage = el('div', { class: 'globe', style: `--t:${duration}ms` }, [
      title,
      el('div', { class: 'globe__scene' }, [
        el('div', { class: 'globe__shake' }, [globeSvg()]),
        el('div', { class: 'globe__reveal', 'aria-hidden': 'true' }, [
          avatar(receiver, 'lg'),
          el('p', { class: 'globe__name', text: receiver.name }),
        ]),
      ]),
      el('div', { class: 'primary-action' }, [
        el('button', { type: 'button', class: 'button button--secondary button--big', text: 'Saltar animación', 'on:click': finish }),
      ]),
    ]);

    container.replaceChildren(stage);
    // Cuando aparece la persona (62 % de la animación), el título lo anuncia.
    titleTimer = setTimeout(() => {
      title.textContent = '¡Te tocó…!';
    }, duration * 0.62);
    timer = setTimeout(finish, duration + 400);
  });
}
