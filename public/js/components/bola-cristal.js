import { el } from '../lib/dom.js';
import { avatar } from './tarjeta-participante.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
export const FIRST_TIME_MS = 5000;
export const REPEAT_MS = 2000;

const FALLING_FLAKES = 34; // nieve que cae todo el tiempo dentro del cristal
const BURST_FLAKES = 46; // nieve del suelo que sale disparada al agitar
const SPARKLES = 14; // destellos dorados al aparecer la persona
const STARS = 28; // estrellas del cielo de fondo

const rand = (min, max) => min + Math.random() * (max - min);

function svg(tag, attrs = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  node.append(...children);
  return node;
}

/** Copos con tamaño, velocidad y deriva al azar. Las variables CSS controlan cada animación. */
function flakes() {
  const falling = Array.from({ length: FALLING_FLAKES }, () =>
    svg('circle', {
      class: 'globe__flake',
      cx: rand(38, 162).toFixed(1),
      cy: rand(28, 150).toFixed(1),
      r: rand(1.4, 3.6).toFixed(1),
      style: `--s:${rand(2.4, 4.6).toFixed(2)}s; --x:${rand(-14, 14).toFixed(1)}px; animation-delay:${(-rand(0, 4)).toFixed(2)}s`,
    }),
  );
  // Estos copos empiezan posados en la nieve del suelo; al agitar suben y luego vuelven a caer despacio.
  const burst = Array.from({ length: BURST_FLAKES }, () =>
    svg('circle', {
      class: 'globe__burst',
      cx: rand(30, 170).toFixed(1),
      cy: rand(146, 158).toFixed(1),
      r: rand(1.6, 3.4).toFixed(1),
      style: `--up:${(-rand(55, 118)).toFixed(0)}px; --dx:${rand(-34, 34).toFixed(0)}px; --dx2:${rand(-18, 18).toFixed(0)}px`,
    }),
  );
  return { falling, burst };
}

/** Globo de nieve: cielo nocturno con luna, pino con luces, casita con ventana encendida y base con placa. */
function globeSvg() {
  const { falling, burst } = flakes();
  const lights = [
    [74, 128, '#ff5a5f'], [90, 122, '#ecc969'], [70, 114, '#7fd1ff'],
    [94, 108, '#ff5a5f'], [78, 100, '#ecc969'], [88, 92, '#7fd1ff'],
  ].map(([cx, cy, color], i) =>
    svg('circle', { class: 'globe__bulb', cx, cy, r: 2.6, fill: color, style: `animation-delay:${(i * 0.18).toFixed(2)}s` }),
  );

  return svg('svg', { class: 'globe__svg', viewBox: '0 0 200 250', role: 'img', 'aria-label': 'Bola de cristal navideña con nieve' }, [
    svg('defs', {}, [
      svg('radialGradient', { id: 'bc-sky', cx: '50%', cy: '30%', r: '75%' }, [
        svg('stop', { offset: '0%', 'stop-color': '#2d5f8a' }),
        svg('stop', { offset: '70%', 'stop-color': '#173a5e' }),
        svg('stop', { offset: '100%', 'stop-color': '#0d2340' }),
      ]),
      svg('radialGradient', { id: 'bc-glass', cx: '35%', cy: '28%', r: '80%' }, [
        svg('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.55' }),
        svg('stop', { offset: '35%', 'stop-color': '#ffffff', 'stop-opacity': '0.08' }),
        svg('stop', { offset: '85%', 'stop-color': '#bfe3f2', 'stop-opacity': '0.12' }),
        svg('stop', { offset: '100%', 'stop-color': '#bfe3f2', 'stop-opacity': '0.45' }),
      ]),
      svg('linearGradient', { id: 'bc-base', x1: '0', x2: '0', y1: '0', y2: '1' }, [
        svg('stop', { offset: '0%', 'stop-color': '#f6dc8c' }),
        svg('stop', { offset: '40%', 'stop-color': '#c9961a' }),
        svg('stop', { offset: '100%', 'stop-color': '#7a5508' }),
      ]),
      svg('linearGradient', { id: 'bc-wood', x1: '0', x2: '0', y1: '0', y2: '1' }, [
        svg('stop', { offset: '0%', 'stop-color': '#8f0e19' }),
        svg('stop', { offset: '100%', 'stop-color': '#5e0910' }),
      ]),
      svg('radialGradient', { id: 'bc-glow', cx: '50%', cy: '50%', r: '50%' }, [
        svg('stop', { offset: '0%', 'stop-color': '#fff8d6', 'stop-opacity': '1' }),
        svg('stop', { offset: '55%', 'stop-color': '#ffd966', 'stop-opacity': '0.55' }),
        svg('stop', { offset: '100%', 'stop-color': '#ffd966', 'stop-opacity': '0' }),
      ]),
      svg('clipPath', { id: 'bc-inside' }, [svg('circle', { cx: 100, cy: 95, r: 80 })]),
    ]),

    // Cielo, luna y estrellitas dentro del cristal
    svg('g', { 'clip-path': 'url(#bc-inside)' }, [
      svg('circle', { cx: 100, cy: 95, r: 80, fill: 'url(#bc-sky)' }),
      svg('circle', { cx: 140, cy: 48, r: 11, fill: '#fff4c2' }),
      svg('circle', { cx: 145, cy: 45, r: 10, fill: '#24507a' }),
      ...[[52, 52], [70, 36], [118, 30], [160, 78], [44, 86]].map(([cx, cy], i) =>
        svg('circle', { class: 'globe__twinkle', cx, cy, r: 1.3, fill: '#ffffff', style: `animation-delay:${i * 0.3}s` }),
      ),
      // Colinas de nieve
      svg('path', { d: 'M18 150 Q60 128 100 142 T182 136 L182 190 L18 190 Z', fill: '#e8f2f8' }),
      svg('path', { d: 'M18 160 Q70 144 120 156 T182 152 L182 190 L18 190 Z', fill: '#ffffff' }),
      // Pino con luces y estrella
      svg('rect', { x: 79, y: 138, width: 8, height: 12, fill: '#5b3a1e' }),
      svg('polygon', { points: '58,140 83,104 108,140', fill: '#0f5132' }),
      svg('polygon', { points: '63,122 83,88 103,122', fill: '#146c43' }),
      svg('polygon', { points: '68,104 83,74 98,104', fill: '#198754' }),
      svg('path', { d: 'M66 136 Q83 128 101 133 M70 118 Q83 112 97 116 M73 100 Q83 95 93 98', stroke: '#ffffff', 'stroke-width': 1.6, fill: 'none', opacity: 0.8 }),
      ...lights,
      svg('polygon', { class: 'globe__star', points: '83,64 85.6,70 92,70.4 87,74.4 88.8,80.6 83,77 77.2,80.6 79,74.4 74,70.4 80.4,70', fill: '#ffd966' }),
      // Casita con ventana encendida y humo
      svg('rect', { x: 114, y: 124, width: 38, height: 28, fill: '#a5111d' }),
      svg('polygon', { points: '109,126 133,106 157,126', fill: '#ffffff' }),
      svg('rect', { x: 140, y: 108, width: 6, height: 12, fill: '#6b4423' }),
      svg('rect', { class: 'globe__window', x: 120, y: 131, width: 10, height: 9, rx: 1, fill: '#ffd966' }),
      svg('rect', { x: 136, y: 134, width: 9, height: 18, rx: 1, fill: '#5e0910' }),
      // Nieve
      svg('g', { class: 'globe__snow' }, falling),
      svg('g', {}, burst),
      // Luz dorada que llena el cristal
      svg('circle', { class: 'globe__light', cx: 100, cy: 95, r: 80, fill: 'url(#bc-glow)' }),
      svg('circle', { cx: 100, cy: 95, r: 80, fill: 'url(#bc-glass)' }),
    ]),

    // Brillos y borde del cristal
    svg('path', { d: 'M46 70 A60 60 0 0 1 92 32', stroke: '#ffffff', 'stroke-width': 8, 'stroke-linecap': 'round', fill: 'none', opacity: 0.7 }),
    svg('path', { d: 'M40 92 A62 62 0 0 1 43 80', stroke: '#ffffff', 'stroke-width': 5, 'stroke-linecap': 'round', fill: 'none', opacity: 0.55 }),
    svg('circle', { cx: 100, cy: 95, r: 80, fill: 'none', stroke: '#ffffff', 'stroke-width': 2.5, opacity: 0.85 }),
    svg('circle', { class: 'globe__rim', cx: 100, cy: 95, r: 82, fill: 'none', stroke: '#ffd966', 'stroke-width': 3 }),

    // Base dorada con banda roja y placa
    svg('path', { d: 'M38 166 Q100 186 162 166 L170 182 Q100 202 30 182 Z', fill: 'url(#bc-base)' }),
    svg('path', { d: 'M30 182 Q100 202 170 182 L178 226 Q100 248 22 226 Z', fill: 'url(#bc-wood)' }),
    svg('path', { d: 'M22 226 Q100 248 178 226 L180 232 Q100 256 20 232 Z', fill: 'url(#bc-base)' }),
    svg('rect', { x: 56, y: 198, width: 88, height: 24, rx: 5, fill: 'url(#bc-base)', stroke: '#7a5508', 'stroke-width': 1.2 }),
  ]);
}

function sparkles() {
  return Array.from({ length: SPARKLES }, (_, i) => {
    const angle = (i / SPARKLES) * Math.PI * 2 + rand(-0.2, 0.2);
    const distance = rand(110, 175);
    return el('span', {
      class: 'globe__sparkle',
      style: `--tx:${(Math.cos(angle) * distance).toFixed(0)}px; --ty:${(Math.sin(angle) * distance).toFixed(0)}px; --size:${rand(8, 16).toFixed(0)}px`,
      'aria-hidden': 'true',
    });
  });
}

function stars() {
  return Array.from({ length: STARS }, () =>
    el('span', {
      class: 'stage__star',
      style: `left:${rand(2, 98).toFixed(1)}%; top:${rand(2, 70).toFixed(1)}%; animation-delay:${(-rand(0, 3)).toFixed(2)}s; --size:${rand(2, 4).toFixed(1)}px`,
      'aria-hidden': 'true',
    }),
  );
}

/**
 * Muestra la bola de cristal: se agita, la nieve sale disparada y vuelve a caer,
 * la bola se ilumina con destellos y aparece la persona, con su nombre en la placa.
 * @param {HTMLElement} container
 * @param {{ receiver: { name: string, photoBase64: string | null }, firstTime: boolean }} props
 * @returns {Promise<void>} Se resuelve al terminar o al pulsar «Saltar animación».
 */
export function playBolaCristal(container, { receiver, firstTime }) {
  const duration = firstTime ? FIRST_TIME_MS : REPEAT_MS;

  return new Promise((resolve) => {
    const timers = [];
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      resolve();
    };

    const title = el('h1', { class: 'globe__title', text: firstTime ? 'Agitando la bola de cristal…' : 'Tu resultado…' });
    const caption = el('p', { class: 'globe__caption', 'aria-live': 'polite' });

    const stage = el('div', { class: 'globe', style: `--t:${duration}ms` }, [
      title,
      el('div', { class: 'stage' }, [
        ...stars(),
        el('div', { class: 'globe__rays', 'aria-hidden': 'true' }),
        el('div', { class: 'globe__scene' }, [
          el('div', { class: 'globe__shadow', 'aria-hidden': 'true' }),
          el('div', { class: 'globe__shake' }, [
            globeSvg(),
            el('div', { class: 'globe__reveal', 'aria-hidden': 'true' }, [avatar(receiver, 'lg')]),
            el('p', { class: 'globe__plaque', 'aria-hidden': 'true', text: receiver.name }),
          ]),
          el('div', { class: 'globe__sparkles' }, sparkles()),
        ]),
      ]),
      caption,
      el('div', { class: 'primary-action' }, [
        el('button', { type: 'button', class: 'button button--secondary button--big', text: 'Saltar animación', 'on:click': finish }),
      ]),
    ]);

    container.replaceChildren(stage);

    // Los textos acompañan cada fase de la animación (y se anuncian a lectores de pantalla).
    const at = (fraction, fn) => timers.push(setTimeout(fn, duration * fraction));
    if (firstTime) at(0.36, () => (caption.textContent = 'Mira cómo cae la nieve… ✨'));
    at(0.62, () => {
      title.textContent = '¡Te tocó…!';
      caption.textContent = receiver.name;
    });
    timers.push(setTimeout(finish, duration + 600));
  });
}
