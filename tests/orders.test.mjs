import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const password = randomUUID();
const address = { street: 'Rua Teste', number: '1', district: 'Centro', city: 'Cidade Teste' };
const orderBody = {
  establishmentId: 'quintal-burger', address, paymentAgreement: 'at_delivery',
  items: [{ productId: 'quintal-smash', quantity: 2, addOns: [{ id: 'extra-cheddar', priceCents: 1 }] }],
  totalCents: 1, responsible: 'Ignorar',
};

// Sempre iniciar uma cópia da API, nunca abrir o banco do projeto.
async function launch(mode = 'test') {
  const root = mkdtempSync(join(tmpdir(), 'perto-orders-'));
  mkdirSync(join(root, 'api'));
  copyFileSync(new URL('../api/server.mjs', import.meta.url), join(root, 'api/server.mjs'));
  const child = spawn(process.execPath, ['api/server.mjs'], {
    cwd: root, windowsHide: true,
    env: { ...process.env, API_PORT: '0', NODE_ENV: mode, JWT_SECRET: randomUUID(), DEMO_PASSWORD: password },
  });
  const closed = once(child, 'close');
  let db;
  let errors = '';
  child.stderr.on('data', chunk => { errors += chunk; });
  async function close() {
    db?.close();
    child.kill();
    await closed;
    rmSync(root, { recursive: true, maxRetries: 3 });
  }
  try {
    const [message] = await Promise.race([
      once(child.stdout, 'data', { signal: AbortSignal.timeout(10000) }),
      closed.then(() => { throw Error('API encerrou durante o teste: ' + errors); }),
    ]);
    const url = String(message).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
    db = new DatabaseSync(join(root, 'data/delivery-local.sqlite'));
    async function request(method, path, expected, cookie = '', body) {
      const response = await fetch(url + '/api/' + path, {
        method, headers: { cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
      });
      const data = await response.json();
      assert.equal(response.status, expected, method + ' ' + path + ' HTTP ' + response.status + ' ' + (data.error || ''));
      return { data, cookie: response.headers.get('set-cookie')?.split(';')[0] };
    }
    return { db, request, close };
  } catch (error) {
    await close();
    throw error;
  }
}

let api, db, request, customer, other, merchant, secondShop;
const login = async email => (await request('POST', 'auth/login', 200, '', { email, password })).cookie;
const create = async (body = orderBody, code = 201) => (await request('POST', 'orders', code, customer, body)).data;
const get = async (path, cookie = customer, code = 200) => (await request('GET', path, code, cookie)).data;
const patch = async (id, action, cookie, code = 200, body = {}) =>
  (await request('PATCH', 'orders/' + id + '/' + action, code, cookie, body)).data;
const advance = (id, status, code = 200) => patch(id, 'status', merchant, code, { status });

before(async () => {
  api = await launch();
  ({ db, request } = api);
  for (const name of ['Cliente', 'Outro']) {
    await request('POST', 'auth/register', 201, '', { name, email: name + '@example.invalid', password });
  }
  customer = await login('cliente@example.invalid');
  other = await login('outro@example.invalid');
  const email = db.prepare("SELECT email FROM users WHERE establishment_id=? AND role='merchant'");
  merchant = await login(email.get(orderBody.establishmentId).email);
  secondShop = await login(email.get('forno-da-vila').email);
});
after(async () => { await api?.close(); });

test('saúde, cadastro, login e sessão', async () => {
  assert.equal((await get('health', '')).status, 'ok');
  assert.equal((await get('auth/me')).user.name, 'Cliente');
  await request('POST', 'auth/login', 401, '', { email: 'cliente@example.invalid', password: randomUUID() });
  await request('POST', 'auth/register', 409, '', { name: 'Cliente', email: 'cliente@example.invalid', password });
  await get('orders', '', 401);
  await get('merchant/products', customer, 403);
});

test('duas modalidades, preços do servidor, itens e autoria', async () => {
  for (const paymentAgreement of ['at_delivery', 'agree_with_establishment']) {
    const order = await create({ ...orderBody, paymentAgreement });
    assert.equal(order.paymentAgreement, paymentAgreement);
    assert.equal(order.subtotalCents, 6800);
    assert.equal(order.totalCents, 7300);
    assert.equal(order.items[0].quantity, 2);
    assert.equal(order.events[0].responsible, 'Cliente');
    assert.equal(order.events[0].status, 'received');
    assert.deepEqual(await get('orders/' + order.id), order);
  }
});

test('listagem e detalhe por titular e estabelecimento', async () => {
  const { id } = await create();
  const path = 'orders/' + id;
  for (const cookie of [customer, merchant]) {
    assert.ok((await get('orders', cookie)).some(order => order.id === id));
    assert.equal((await get(path, cookie)).id, id);
  }
  for (const cookie of [other, secondShop]) {
    assert.deepEqual(await get('orders', cookie), []);
    await get(path, cookie, 404);
  }
  await get(path, '', 401);
  await get('orders/ausente', customer, 404);
  await get(path + '/extra', customer, 404);
  await patch(id, 'status', secondShop, 404, { status: 'preparing' });
  await patch(id, 'cancel', other, 404);
});

test('transições válidas e inválidas com histórico persistido', async () => {
  const { id } = await create();
  await advance(id, 'delivered', 400);
  await advance(id, 'preparing');
  await patch(id, 'refuse', merchant, 400);
  await patch(id, 'cancel', customer, 400);
  await advance(id, 'out_for_delivery');
  await patch(id, 'cancel', customer, 400);
  await patch(id, 'cancellation-request', customer, 400);
  await advance(id, 'delivered');
  await advance(id, 'preparing', 400);
  await patch(id, 'cancel', customer, 400);
  const order = await get('orders/' + id);
  assert.deepEqual(order.events.map(e => e.status), ['received', 'preparing', 'out_for_delivery', 'delivered']);
  const actor = (await get('auth/me', merchant)).user.name;
  assert.ok(order.events.slice(1).every(e => e.responsible === actor && e.occurredAt));
});

test('recusa exclusiva da loja no recebimento e visível ao cliente', async () => {
  const { id } = await create();
  await patch(id, 'refuse', customer, 403);
  await patch(id, 'refuse', secondShop, 404);
  await patch(id, 'refuse', merchant);
  await patch(id, 'refuse', merchant, 400);
  await patch(id, 'cancel', customer, 400);
  const order = await get('orders/' + id);
  assert.equal(order.status, 'refused');
  assert.deepEqual(order.events.map(e => e.status), ['received', 'refused']);
  assert.equal((await get('orders')).find(o => o.id === id).status, 'refused');
});

test('cancelamento imediato e solicitação em preparação são distintos', async () => {
  const a = await create();
  await patch(a.id, 'cancel', customer);
  const cancelled = await get('orders/' + a.id);
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(cancelled.events.at(-1).responsible, 'Cliente');
  const b = await create();
  await advance(b.id, 'preparing');
  const requested = await patch(b.id, 'cancellation-request', customer);
  assert.equal(requested.status, 'preparing');
  assert.ok(requested.cancellationRequestAt);
  assert.equal(requested.events.length, 3);
  await patch(b.id, 'cancellation-request', customer, 400);
});

test('falha de evento desfaz criação, avanço, recusa, cancelamento e solicitação', async () => {
  const a = await create();
  const b = await create();
  await advance(b.id, 'preparing');
  const snapshot = () => ['orders', 'order_items', 'order_events'].map(table =>
    db.prepare('SELECT * FROM ' + table + ' ORDER BY rowid').all());
  const original = snapshot();
  db.exec("CREATE TRIGGER test_failure BEFORE INSERT ON order_events BEGIN SELECT RAISE(ABORT,'teste'); END");
  try {
    await create(orderBody, 500);
    await advance(a.id, 'preparing', 500);
    await patch(a.id, 'refuse', merchant, 500);
    await patch(a.id, 'cancel', customer, 500);
    await patch(b.id, 'cancellation-request', customer, 500);
    assert.deepEqual(snapshot(), original);
  } finally {
    db.exec('DROP TRIGGER test_failure');
  }
});
