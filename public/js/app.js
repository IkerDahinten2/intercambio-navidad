// Punto de entrada de index.html: decide qué pantalla mostrar y conecta las páginas con el cliente de la API.

import * as api from './api/client.js';
import { prefersReducedMotion, showScreen, toast } from './lib/dom.js';
import { renderHome } from './pages/home.js';
import { renderProfile } from './pages/profile.js';
import { prepareWishImage } from './lib/foto.js';
import { askIdentity, renderResult } from './pages/reveal.js';
import { playBolaCristal } from './components/bola-cristal.js';

const SESSION_KEY = 'intercambio.participantId';
const WAITING_REFRESH_MS = 30000;

const containers = {
  home: document.getElementById('home-content'),
  profile: document.getElementById('profile-content'),
  reveal: document.getElementById('reveal-content'),
};
const errorMessage = document.getElementById('error-message');
document.getElementById('retry-button').addEventListener('click', () => start());

let waitingTimer = null;

const getSession = () => localStorage.getItem(SESSION_KEY);
const setSession = (id) => (id ? localStorage.setItem(SESSION_KEY, id) : localStorage.removeItem(SESSION_KEY));

function stopWaiting() {
  clearInterval(waitingTimer);
  waitingTimer = null;
}

function showError(message) {
  stopWaiting();
  errorMessage.textContent = message;
  showScreen('error');
}

function showLoading(text = 'Cargando…') {
  document.getElementById('loading-text').textContent = text;
  showScreen('loading');
}

async function start() {
  stopWaiting();
  showLoading();
  try {
    const { participants } = await api.getParticipants();
    const saved = getSession();
    if (saved && participants.some((p) => p.id === saved)) {
      await openProfile(saved);
    } else {
      setSession(null);
      openHome(participants);
    }
  } catch (error) {
    showError(error.message);
  }
}

function openHome(participants) {
  stopWaiting();
  renderHome(containers.home, {
    participants,
    onPick: async (id) => {
      setSession(id);
      showLoading();
      try {
        await openProfile(id);
      } catch (error) {
        showError(error.message);
      }
    },
  });
  showScreen('home');
}

async function openProfile(id, { quiet = false } = {}) {
  const [me, list] = await Promise.all([api.getMe(id), api.getParticipants()]).catch((error) => {
    if (error.status === 404) {
      // La persona ya no está en la lista: volvemos a «¿Quién eres?».
      setSession(null);
      return [null, null];
    }
    throw error;
  });
  if (!me) {
    await start();
    return;
  }

  renderProfile(containers.profile, {
    me: me.participant,
    participants: list.participants,
    drawn: me.drawn,
    revealed: me.revealed,
    onSaveWishes: async (wishes) => (await api.saveWishes(id, wishes)).participant.wishes,
    onAddImage: async (wishId, file) => {
      const prepared = await prepareWishImage(file);
      return (await api.addWishImage(id, wishId, prepared)).participant.wishes;
    },
    onRemoveImage: async (imageId) => (await api.deleteWishImage(id, imageId)).participant.wishes,
    onPrimary: () => revealFlow(me.participant),
    onNotMe: () => {
      setSession(null);
      openHome(list.participants);
    },
  });
  if (!quiet) showScreen('profile');

  // Mientras se espera el sorteo, revisamos cada cierto tiempo para activar el botón solo.
  stopWaiting();
  if (!me.drawn) {
    waitingTimer = setInterval(async () => {
      if (document.hidden) return;
      try {
        const latest = await api.getMe(id);
        if (latest.drawn) {
          await openProfile(id, { quiet: true });
          toast('¡Ya se abrió el sorteo! 🎄');
        }
      } catch {
        // Si falla una revisión, se intenta en la siguiente.
      }
    }, WAITING_REFRESH_MS);
  }
}

async function revealFlow(person) {
  const confirmed = await askIdentity(person.name);
  if (!confirmed) return;

  stopWaiting();
  showLoading('Buscando tu resultado…');
  try {
    const { receiver, firstTime } = await api.reveal(person.id);
    // Con movimiento reducido se muestra el resultado directo, sin animación.
    if (!prefersReducedMotion()) {
      showScreen('reveal');
      await playBolaCristal(containers.reveal, { receiver, firstTime });
    }
    renderResult(containers.reveal, {
      receiver,
      onBack: async () => {
        showLoading();
        try {
          await openProfile(person.id);
        } catch (error) {
          showError(error.message);
        }
      },
    });
    showScreen('reveal');
  } catch (error) {
    showError(error.message);
  }
}

start();
