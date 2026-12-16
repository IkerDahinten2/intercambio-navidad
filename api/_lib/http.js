// Utilidades de la capa HTTP. Vercel no publica como función los archivos que empiezan con «_».

import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../src/domain/errors.js';
import { ConfigError, getAdminKey } from '../../src/infrastructure/config.js';
import { isValidAdminKey } from '../../src/infrastructure/adminGuard.js';

const GENERIC_ERROR = 'Algo salió mal. Intenta de nuevo en un momento.';

export function sendJson(res, status, data, cacheControl = 'no-store') {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  res.end(JSON.stringify(data));
}

/** Traduce un error tipado a código HTTP y mensaje en español. */
export function toHttpError(error) {
  const withField = (status) => ({
    status,
    body: { error: { message: error.message, ...(error.field ? { field: error.field } : {}) } },
  });
  if (error instanceof ValidationError) return withField(400);
  if (error instanceof UnauthorizedError) return withField(401);
  if (error instanceof NotFoundError) return withField(404);
  if (error instanceof ConflictError) return withField(409);
  return { status: 500, body: { error: { message: GENERIC_ERROR } } };
}

/** Devuelve el body como objeto. Vercel ya lo convierte desde JSON; si llega como texto, se intenta aquí. */
export function readBody(req) {
  let body;
  try {
    body = req.body;
  } catch {
    // Vercel lanza al leer req.body si el JSON es inválido.
    throw new ValidationError('No entendimos los datos enviados.');
  }
  if (typeof body === 'string') {
    try {
      body = body.trim() === '' ? {} : JSON.parse(body);
    } catch {
      throw new ValidationError('No entendimos los datos enviados.');
    }
  }
  if (body === undefined || body === null) body = {};
  if (typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError('No entendimos los datos enviados.');
  }
  return body;
}

export function readQuery(req) {
  if (req.query && typeof req.query === 'object') return req.query;
  const url = new URL(req.url ?? '/', 'http://localhost');
  return Object.fromEntries(url.searchParams);
}

/** Exige la clave de administrador en x-admin-key. Devuelve el actor para los servicios. */
export function requireAdminKey(req) {
  const header = req.headers?.['x-admin-key'];
  if (!isValidAdminKey(Array.isArray(header) ? header[0] : header, getAdminKey())) {
    throw new UnauthorizedError('La clave de administración no es correcta.');
  }
  return { isAdmin: true };
}

/**
 * Crea un handler de Vercel que acepta solo los métodos indicados.
 * Cada función recibe (req) y devuelve { status?, body, cacheControl? }.
 * @param {Record<string, (req: any) => Promise<{ status?: number, body: unknown, cacheControl?: string }>>} methods
 */
export function route(methods) {
  return async function handler(req, res) {
    const fn = methods[req.method];
    if (!fn) {
      res.setHeader('Allow', Object.keys(methods).join(', '));
      return sendJson(res, 405, { error: { message: 'Esta acción no está permitida aquí.' } });
    }
    try {
      const { status = 200, body, cacheControl } = await fn(req);
      return sendJson(res, status, body, cacheControl);
    } catch (error) {
      const { status, body } = toHttpError(error);
      if (status === 500) {
        // Solo el tipo y el mensaje: nunca el body, la URI ni la clave.
        console.error(
          error instanceof ConfigError ? `Configuración incompleta: ${error.variable}` : error,
        );
      }
      return sendJson(res, status, body);
    }
  };
}
