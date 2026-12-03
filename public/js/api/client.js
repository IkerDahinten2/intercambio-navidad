// Único punto de contacto entre la interfaz y el backend.
// Las pantallas nunca llaman a fetch directamente.

const TIMEOUT_MS = 15000;
const ADMIN_KEY_STORAGE = 'intercambio.adminKey';

const NETWORK_ERROR = 'No pudimos conectarnos. Revisa tu internet e intenta de nuevo.';
const GENERIC_ERROR = 'Algo salió mal. Intenta de nuevo en un momento.';

export class ApiError extends Error {
  constructor(message, { status = 0, field } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.field = field;
  }
}

async function request(path, { method = 'GET', body, admin = false } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (admin) headers['x-admin-key'] = getAdminKey() ?? '';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(NETWORK_ERROR);
  } finally {
    clearTimeout(timer);
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Respuesta sin JSON (por ejemplo, una página de error del hosting).
  }
  if (!response.ok) {
    throw new ApiError(data?.error?.message ?? GENERIC_ERROR, {
      status: response.status,
      field: data?.error?.field,
    });
  }
  return data;
}

// ——— Públicas ———

/** @returns {Promise<{ status: 'abierto' | 'sorteado', participants: Participant[] }>} */
export const getParticipants = () => request('/api/participants');

/** @returns {Promise<{ participant: Participant, status: string, drawn: boolean, revealed: boolean }>} */
export const getMe = (participantId) =>
  request(`/api/me?participantId=${encodeURIComponent(participantId)}`);

/** @returns {Promise<{ participant: Participant }>} */
export const saveWishes = (participantId, wishes) =>
  request('/api/wishes', { method: 'PUT', body: { participantId, wishes } });

/** @returns {Promise<{ receiver: Participant, firstTime: boolean }>} */
export const reveal = (participantId) =>
  request('/api/reveal', { method: 'POST', body: { participantId } });

// ——— Administración ———
// La clave se guarda solo en esta pestaña (sessionStorage) y viaja en el header x-admin-key.

export function getAdminKey() {
  return sessionStorage.getItem(ADMIN_KEY_STORAGE);
}

export function setAdminKey(key) {
  if (key) sessionStorage.setItem(ADMIN_KEY_STORAGE, key);
  else sessionStorage.removeItem(ADMIN_KEY_STORAGE);
}

export const getAssignments = () => request('/api/admin/assignments', { admin: true });

export const createParticipant = (data) =>
  request('/api/admin/participants', { method: 'POST', body: data, admin: true });

export const updateParticipant = (id, data) =>
  request(`/api/admin/participants/${encodeURIComponent(id)}`, { method: 'PUT', body: data, admin: true });

export const deleteParticipant = (id) =>
  request(`/api/admin/participants/${encodeURIComponent(id)}`, { method: 'DELETE', admin: true });

export const openDraw = () => request('/api/admin/open', { method: 'POST', admin: true });

export const resetDraw = (confirmation) =>
  request('/api/admin/reset', { method: 'POST', body: { confirmation }, admin: true });

/**
 * @typedef {{ id: string, name: string, photoBase64: string | null, wishes: string[] }} Participant
 */
