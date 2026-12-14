import { send, readBody, handleError, fail, servePage } from './http.mjs';
import { account, authorize } from './modules/auth.mjs';
import { catalog } from './modules/catalog.mjs';
import { orders } from './modules/orders.mjs';

const customer = ['customer'];
const merchant = ['merchant'];
const either = [...customer, ...merchant];
// Uma rota é pública somente quando declarada com lista vazia.
const routes = {
  health: { GET: [[], ({ res }) => send(res, 200, { status: 'ok', database: 'sqlite' })] },
  'auth/register': { POST: [[], account] },
  'auth/login': { POST: [[], account] },
  'auth/logout': { POST: [[], account] },
  'auth/me': { GET: [[], account] },
  establishments: { GET: [[], catalog] },
  products: { GET: [[], catalog] },
  'merchant/profile': { GET: [merchant, catalog], PATCH: [merchant, catalog] },
  'merchant/products': { GET: [merchant, catalog], POST: [merchant, catalog] },
  'merchant/products/:id': { PATCH: [merchant, catalog], DELETE: [merchant, catalog] },
  orders: { GET: [either, orders], POST: [customer, orders] },
  'orders/:id': { GET: [either, orders] },
  'orders/:id/status': { PATCH: [merchant, orders] },
  'orders/:id/refuse': { PATCH: [merchant, orders] },
  'orders/:id/cancel': { PATCH: [customer, orders] },
  'orders/:id/cancellation-request': { PATCH: [customer, orders] },
};

export async function app(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  try {
    const url = new URL(req.url, 'http://localhost');
    const [, prefix, ...parts] = url.pathname.split('/');
    if (prefix !== 'api') return await servePage(req, res, url.pathname);
    const [area, id, action] = parts;
    if (parts.some(p => !/^[a-zA-Z0-9_-]{1,100}$/.test(p))) fail(404, 'Rota não encontrada.');
    if (area === 'orders' && id) parts[1] = ':id';
    if (area === 'merchant' && id === 'products' && action) parts[2] = ':id';
    const key = parts.join('/');
    if (!Object.hasOwn(routes, key)) fail(404, 'Rota não encontrada.');
    const methods = routes[key];
    if (!Object.hasOwn(methods, req.method)) {
      const allow = Object.keys(methods).join(', ');
      res.setHeader('Allow', allow);
      if (req.method === 'OPTIONS') return send(res, 204, {});
      fail(405, 'Método não permitido.');
    }
    const [roles, handler] = methods[req.method];
    const body = req.method === 'GET' ? {} : await readBody(req);
    const session = authorize(req, roles);
    await handler({ req, res, session, url, area, id, action, body });
  } catch (error) {
    handleError(res, error);
  }
}
