import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { launch, password } from './server.mjs';

const address = { street: 'Rua Teste', number: '1', district: 'Centro', city: 'Cidade Teste' };
const orderBody = {
  establishmentId: 'quintal-burger', address, paymentAgreement: 'at_delivery',
  items: [{ productId: 'quintal-smash', quantity: 2, addOns: [{ id: 'extra-cheddar', priceCents: 1 }] }],
  totalCents: 1, responsible: 'Ignorar',
};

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

const decide = (id, requestId, decision, code = 200, cookie = merchant) =>
  patch(id, 'cancellation-decision', cookie, code, { requestId, decision });

async function pending() {
  const { id } = await create();
  await advance(id, 'preparing');
  return patch(id, 'cancellation-request', customer);
}

test('RF16 recusa mantém preparo, reenvio tem identidade própria e aceite persiste', async () => {
  const { id, cancellationRequestId: first } = await pending();
  assert.ok(first);
  await decide(id, first, 'accept', 401, '');
  await decide(id, first, 'accept', 403, customer);
  await decide(id, first, 'accept', 404, secondShop);
  await decide(id, first, 'talvez', 400);
  await decide(id, undefined, 'accept', 400);
  const rejected = await decide(id, first, 'reject');
  assert.equal(rejected.status, 'preparing');
  assert.equal(rejected.cancellationRequestAt, undefined);
  assert.equal(rejected.events.at(-1).eventType, 'cancellation_rejected');
  const again = await patch(id, 'cancellation-request', customer);
  assert.notEqual(again.cancellationRequestId, first);
  await decide(id, first, 'accept', 409);
  const result = await decide(id, again.cancellationRequestId, 'accept');
  assert.equal(result.status, 'cancelled');
  assert.equal(result.events.at(-1).eventType, 'cancellation_accepted');
  assert.equal(result.events.at(-1).previousStatus, 'preparing');
  await advance(id, 'out_for_delivery', 400);
  const copy = await launch('test', db);
  try {
    assert.deepEqual((await copy.request('GET','orders/'+id,200,customer)).data,result);
  } finally { await copy.close(); }
});

test('RF16 saída sem decisão encerra análise sem registrar recusa', async () => {
  const { id, cancellationRequestId } = await pending();
  const result = await advance(id,'out_for_delivery');
  assert.equal(result.cancellationRequestAt,undefined);
  assert.deepEqual(result.events.slice(-2).map(e=>e.eventType),['cancellation_closed','status_changed']);
  await decide(id,cancellationRequestId,'accept',409);
  await advance(id,'delivered');
  await decide(id,cancellationRequestId,'reject',409);
});

test('RF16 rollback, disputa entre análises e saída em paralelo', async () => {
  for (const rival of ['reject','dispatch']) {
    const { id, cancellationRequestId: key } = await pending();
    const original = await get('orders/'+id);
    db.exec("CREATE TRIGGER fail_review BEFORE INSERT ON order_events BEGIN SELECT RAISE(ABORT,'teste'); END");
    try {
      for (const choice of ['accept','reject']) await decide(id,key,choice,500);
      await advance(id,'out_for_delivery',500);
      assert.deepEqual(await get('orders/'+id),original);
    } finally { db.exec('DROP TRIGGER fail_review'); }
    const race = await Promise.all([
      decide(id,key,'accept',[200,409]),
      rival === 'reject' ? decide(id,key,'reject',[200,409]) : advance(id,'out_for_delivery',[200,400]),
    ]);
    const result = await get('orders/'+id);
    assert.equal(race.filter(r=>r.events).length,1);
    assert.equal(result.events.filter(e=>/^cancellation_(accepted|rejected|closed)$/.test(e.eventType)).length,1);
    assert.equal(result.cancellationRequestAt,undefined);
    assert.deepEqual(result,race.find(r=>r.events));
  }
});

test('RF15 matriz completa de avanços e terminais', async () => {
  const flow = ['received','preparing','out_for_delivery','delivered'];
  const states = [...flow,'refused','cancelled'];
  for (const state of states) {
    const { id } = await create();
    if (state === 'refused') await patch(id,'refuse',merchant);
    else if (state === 'cancelled') await patch(id,'cancel',customer);
    else for (const step of flow.slice(1,flow.indexOf(state)+1)) await advance(id,step);
    const next = flow.includes(state) ? flow[flow.indexOf(state)+1] : undefined;
    const before = await get('orders/'+id);
    for (const target of states) if (target !== next) await advance(id,target,400);
    assert.deepEqual(await get('orders/'+id),before);
    if (next) assert.equal((await advance(id,next)).status,next);
  }
});

test('RF05 adicionais desconhecidos, repetidos ou malformados e loja fechada', async () => {
  for (const addOns of [[{id:'ausente'}],[{id:'extra-cheddar'},{id:'extra-cheddar'}],{}])
    await create({...orderBody,items:[{...orderBody.items[0],addOns}]},400);
  await request('PATCH','merchant/profile',200,merchant,{isOpen:false});
  try { await create(orderBody,400); }
  finally { await request('PATCH','merchant/profile',200,merchant,{isOpen:true}); }
});

test('RF05 total apresentado desatualizado exige nova confirmação sem gravar', async () => {
  const count = (await get('orders')).length;
  await create({...orderBody,expectedTotalCents:1},409);
  assert.equal((await get('orders')).length,count);
  assert.equal((await create({...orderBody,expectedTotalCents:7300})).totalCents,7300);
});
