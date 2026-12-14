import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { root, isProduction, origins } from './config.mjs';

export function clean(value = '', max = 250) {
  if (typeof value !== 'string' || value.length > max) fail(400, 'Texto inválido ou longo demais.');
  return value.trim();
}

export function checkOrigin(req) {
  const { origin, referer } = req.headers;
  if (req.headers['sec-fetch-site'] === 'cross-site') fail(403, 'Origem não permitida.');
  let source = origin;
  if (source === undefined && referer) {
    try { source = new URL(referer).origin; } catch { fail(403, 'Origem inválida.'); }
  }
  // Sem Origin/Referer, aceitar apenas cliente explícito. A API não habilita CORS.
  if (source === undefined ? req.headers['x-perto-request'] !== '1' : !origins.has(source)) {
    fail(403, 'Origem não permitida.');
  }
}
export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

export function send(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(data));
}

export async function readBody(req) {
  const max = 100_000;
  if (Number(req.headers['content-length']) > max) fail(413, 'Requisição muito grande.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > max) { req.resume(); fail(413, 'Requisição muito grande.'); }
    chunks.push(chunk);
  }
  if (!size) return {};
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    fail(415, 'Envie JSON.');
  }
  let body;
  try {
    body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    fail(400, 'JSON inválido.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Objeto JSON obrigatório.');
  return body;
}

export function handleError(res, error) {
  const known = Number.isInteger(error.status) && error.status >= 400 && error.status < 500;
  if (!known) console.error('Falha interna da API', error.code || 'INTERNAL');
  if (!res.headersSent) send(res, known ? error.status : error.status === 503 ? 503 : 500,
    { error: known ? error.message : 'Falha ao processar a solicitação.' });
  else res.end();
}

const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2' };
export async function servePage(req, res, pathname) {
  if (req.method !== 'GET') fail(405, 'Método não permitido.');
  if (!isProduction && pathname === '/') return send(res, 200, { service: 'Pertô API' });
  const dir = path.join(root, 'dist');
  const file = path.resolve(dir, path.extname(pathname) ? '.' + pathname : 'index.html');
  if (!file.startsWith(dir + path.sep)) fail(403, 'Acesso negado.');
  const content = await readFile(file).catch(() => fail(404, 'Página não encontrada.'));
  res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
  res.end(content);
}
