import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { DatabaseSync, backup } from 'node:sqlite';
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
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
async function launch(mode = 'test', existing) {
  const root = mkdtempSync(join(tmpdir(), 'perto-orders-'));
  if (existing) {
    mkdirSync(join(root, 'data'));
    await backup(existing, join(root, 'data/delivery-local.sqlite'));
  }
  cpSync(new URL('../api/', import.meta.url), join(root, 'api'), { recursive: true });
  // Só o processo filho de teste usa um relógio fixo para forçar colisões.
  const args = mode === 'test' ? ['--import', 'data:text/javascript,Date.now%3D()%3D%3E1800000000000'] : [];
  const child = spawn(process.execPath, [...args, 'api/server.mjs'], {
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
      (async () => {
        for await (const line of child.stdout) if (String(line).includes('http://')) return [line];
        throw Error('API não iniciou: ' + errors);
      })(),
      new Promise((_, reject) => setTimeout(() => reject(Error('Tempo de inicialização excedido.')), 10000).unref()),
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
      const allowed = Array.isArray(expected) ? expected : [expected];
      assert.ok(allowed.includes(response.status), method + ' ' + path + ' HTTP ' + response.status + ' ' + (data.error || ''));
      return { data, status: response.status, cookie: response.headers.get('set-cookie')?.split(';')[0] };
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
  assert.equal(db.prepare('SELECT status FROM orders WHERE id=?').get(id).status, 'refused');
  assert.equal(order.events.at(-1).previousStatus, 'received');
  assert.equal(order.events.at(-1).eventType, 'refused');
  assert.equal(db.prepare("SELECT actor_id FROM order_events WHERE order_id=? AND status='refused'").get(id).actor_id,
    (await get('auth/me', merchant)).user.id);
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
  assert.equal(requested.events.at(-1).eventType, 'cancellation_requested');
  assert.equal(requested.events.at(-1).previousStatus, 'preparing');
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

test('catálogo, endereço, quantidades, loja e produto inválidos', async () => {
  const stores = await get('establishments', '');
  assert.equal(stores.length, 4);
  assert.equal((await get('products', '')).length, 12);
  const [item] = orderBody.items;
  const beforeCount = (await get('orders')).length;
  for (const invalid of [
    { address: {} }, { items: [] }, { paymentAgreement: 'online' },
    { establishmentId: 'outra' }, { establishmentId: 'forno-da-vila' },
    { items: [{ ...item, productId: 'inexistente' }] },
    ...[0, -1, 21, 1.5].map(quantity => ({ items: [{ ...item, quantity }] })),
  ]) await create({ ...orderBody, ...invalid }, 400);
  assert.equal((await get('orders')).length, beforeCount);
});

test('arquivamento e pausa impedem compras sem perder o histórico', async () => {
  const product = (await request('POST', 'merchant/products', 201, merchant, {
    name: 'Item teste', description: 'Teste', priceCents: 3500, category: 'Teste',
  })).data;
  const path = 'merchant/products/' + product.id;
  const body = { ...orderBody, items: [{ productId: product.id, quantity: 1 }] };
  const order = await create(body);
  await request('PATCH', path, 404, secondShop, { available: false });
  await request('PATCH', path, 200, merchant, { available: false, priceCents: 4200 });
  await create(body, 400);
  await request('DELETE', path, 200, merchant);
  await create(body, 400);
  // Linha legada inconsistente: archived deve prevalecer sobre available.
  db.prepare('UPDATE products SET available=1 WHERE id=?').run(product.id);
  await create(body, 400);
  await request('PATCH', path, 404, merchant, { available: true });
  assert.ok(!(await get('products', '')).some(p => p.id === product.id));
  assert.deepEqual(await get('orders/' + order.id), order);
});

test('relógio fixo não duplica códigos públicos nem altera pedidos anteriores', async () => {
  const first = await create();
  const second = await create();
  assert.match(second.displayId, /^PT-\d{7}$/);
  assert.notEqual(first.displayId, second.displayId);
  assert.equal((await get('orders/' + first.id)).displayId, first.displayId);
});

test('decisões simultâneas incompatíveis produzem só um evento terminal de decisão', async () => {
  const { id } = await create();
  const race = await Promise.all([
    ['status', merchant, { status: 'preparing' }], ['refuse', merchant, {}], ['cancel', customer, {}],
  ].map(([action, cookie, body]) => request('PATCH', 'orders/' + id + '/' + action, [200, 400], cookie, body)));
  assert.equal(race.filter(r => r.status === 200).length, 1);
  const persisted = await get('orders/' + id);
  assert.equal(persisted.events.length, 2);
  assert.equal(persisted.status, race.find(r => r.status === 200).data.status);
  assert.equal(persisted.events[1].status, persisted.status);
});

test('banco íntegro após operações', () => {
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  assert.equal(db.prepare(`SELECT count(*) n FROM orders o
    WHERE NOT EXISTS (SELECT 1 FROM order_events WHERE order_id=o.id)
    OR NOT EXISTS (SELECT 1 FROM order_items WHERE order_id=o.id)`).get().n, 0);
});

test('reinicialização em produção preserva registros anteriores', async () => {
  const order = await create();
  await patch(order.id, 'refuse', merchant);
  const persisted = await get('orders/' + order.id);
  const restarted = await launch('production', db);
  try {
    const auth = await restarted.request('POST', 'auth/login', 200, '', { email: 'cliente@example.invalid', password });
    const result = await restarted.request('GET', 'orders/' + order.id, 200, auth.cookie);
    assert.deepEqual(result.data, persisted);
  } finally {
    await restarted.close();
  }
});

for (const mode of ['development', 'production']) {
  test('inicialização isolada em ' + mode, async () => {
    const server = await launch(mode);
    try {
      const counts = ['users', 'establishments', 'products'].map(table =>
        server.db.prepare('SELECT count(*) n FROM ' + table).get().n);
      assert.deepEqual(counts, mode === 'production' ? [0, 0, 0] : [5, 4, 12]);
    } finally {
      await server.close();
    }
  });
}
