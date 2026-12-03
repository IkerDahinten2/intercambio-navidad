// Servidor local para desarrollo: sirve public/ y ejecuta los handlers de api/
// con la misma forma que Vercel (req.body ya convertido desde JSON y req.query).
//
//   npm run dev            → usa MONGODB_URI y ADMIN_KEY de .env si existen
//   Sin MONGODB_URI        → guarda todo en memoria (se pierde al cerrar)
//   Sin ADMIN_KEY          → genera una clave temporal y la muestra en la consola
//
// No se publica en Vercel: solo sirve para probar en la computadora.

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PUBLIC_DIR = join(ROOT, 'public');
const API_DIR = join(ROOT, 'api');
const PORT = Number(process.env.PORT) || 3000;
const MAX_BODY = 5 * 1024 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
};

if (!process.env.ADMIN_KEY) {
  process.env.ADMIN_KEY = randomBytes(9).toString('base64url');
  console.log(`Clave de administración temporal: ${process.env.ADMIN_KEY}`);
}

if (!process.env.MONGODB_URI) {
  const { useRepositories } = await import('../api/_lib/services.js');
  const { createMemoryRepositories } = await import('../tests/fakes/memoryRepositories.js');
  useRepositories(createMemoryRepositories());
  console.log('Sin MONGODB_URI: los datos se guardan en memoria y se pierden al cerrar.');
}

// Mismas cabeceras globales que vercel.json («/(.*)»), para probar la CSP en local.
const vercelConfig = JSON.parse(await readFile(join(ROOT, 'vercel.json'), 'utf8').catch(() => '{}'));
const globalHeaders = (vercelConfig.headers ?? [])
  .filter((rule) => rule.source === '/(.*)')
  .flatMap((rule) => rule.headers);

/** Busca el handler de api/ para una ruta, incluido el segmento dinámico [id]. */
async function findHandler(pathname) {
  const parts = pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  if (parts.length === 0 || parts.some((p) => p.startsWith('_') || p.includes('..'))) return null;

  const exact = join(API_DIR, ...parts) + '.js';
  if (await isFile(exact)) return { file: exact, params: {} };

  const dynamic = join(API_DIR, ...parts.slice(0, -1), '[id].js');
  if (await isFile(dynamic)) return { file: dynamic, params: { id: decodeURIComponent(parts.at(-1)) } };
  return null;
}

async function isFile(path) {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

function readRawBody(req) {
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('Body demasiado grande'));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleApi(req, res, url) {
  const found = await findHandler(url.pathname);
  if (!found) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ error: { message: 'No encontramos esa dirección.' } }));
  }
  const raw = await readRawBody(req);
  const isJson = (req.headers['content-type'] ?? '').includes('application/json');
  let parsed = raw;
  let invalidJson = false;
  if (isJson && raw) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      invalidJson = true;
    }
  }
  // Igual que Vercel: leer req.body con JSON inválido lanza un error.
  Object.defineProperty(req, 'body', {
    get() {
      if (invalidJson) throw new SyntaxError('JSON inválido');
      return parsed;
    },
  });
  req.query = { ...Object.fromEntries(url.searchParams), ...found.params };

  const { default: handler } = await import(pathToFileURL(found.file).href);
  await handler(req, res);
}

async function handleStatic(res, url) {
  let pathname = decodeURIComponent(url.pathname);
  if (pathname.endsWith('/')) pathname += 'index.html';
  let file = normalize(join(PUBLIC_DIR, pathname));
  if (!file.startsWith(PUBLIC_DIR + sep)) {
    res.writeHead(403);
    return res.end();
  }
  // Igual que cleanUrls de Vercel: /admin → admin.html
  if (!extname(file) && (await isFile(`${file}.html`))) file = `${file}.html`;
  try {
    const content = await readFile(file);
    res.writeHead(200, {
      'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(content);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('No encontrado');
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  for (const { key, value } of globalHeaders) res.setHeader(key, value);
  try {
    if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
    else await handleStatic(res, url);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Error del servidor local');
  }
}).listen(PORT, () => {
  console.log(`Intercambio navideño en http://localhost:${PORT}  (panel: /admin.html)`);
});
