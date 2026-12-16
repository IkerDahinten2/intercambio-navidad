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

async function request(path, { method = 'GET', body, admin = false, cache = 'no-store' } = {}) {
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
      cache,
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

/**
 * Reemplaza la lista de deseos. Los deseos que ya existían van como { id, text } para conservar sus fotos.
 * @param {string} participantId
 * @param {({ id: string, text: string } | string)[]} wishes
 * @returns {Promise<{ participant: Participant }>}
 */
export const saveWishes = (participantId, wishes) =>
  request('/api/wishes', { method: 'PUT', body: { participantId, wishes } });

/** @returns {Promise<{ participant: Participant }>} */
export const addWishImage = (participantId, wishId, { image, thumb }) =>
  request('/api/wish-images', { method: 'POST', body: { participantId, wishId, image, thumb } });

/** @returns {Promise<{ participant: Participant }>} */
export const deleteWishImage = (participantId, imageId) =>
  request(
    `/api/wish-images?participantId=${encodeURIComponent(participantId)}&imageId=${encodeURIComponent(imageId)}`,
    { method: 'DELETE' },
  );

/** Imagen en tamaño grande. El navegador la puede guardar: una imagen nunca cambia. */
export const getWishImage = (id) =>
  request(`/api/wish-images?id=${encodeURIComponent(id)}`, { cache: 'default' });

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
 * @typedef {{ id: string, thumb: string }} WishImage
 * @typedef {{ id: string, text: string, images: WishImage[] }} Wish
 * @typedef {{ id: string, name: string, photoBase64: string | null, wishes: Wish[] }} Participant
 */
