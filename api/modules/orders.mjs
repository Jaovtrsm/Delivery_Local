import { orderAddress } from './addresses.mjs';
import { randomUUID } from 'node:crypto';
import { db, rows } from '../database/connection.mjs';
import { clean, fail as orderError, send } from '../http.mjs';

function orderById(id){const o=db.prepare('SELECT o.*,e.name AS establishment_name,u.name AS customer_name FROM orders o JOIN establishments e ON e.id=o.establishment_id JOIN users u ON u.id=o.customer_id WHERE o.id=?').get(id);if(!o)return null;
  const result={id:o.id,displayId:o.display_id,establishmentId:o.establishment_id,establishmentName:o.establishment_name,customerName:o.customer_name,address:JSON.parse(o.address_json),paymentAgreement:o.payment_agreement,deliveryFeeCents:o.delivery_fee_cents,subtotalCents:o.subtotal_cents,totalCents:o.total_cents,status:o.status,createdAt:o.created_at,statusUpdatedAt:o.updated_at,cancellationRequestAt:o.status === 'preparing' && o.cancellation_request_at || undefined,simulation:false,
    items:rows('SELECT * FROM order_items WHERE order_id=?',id).map(i=>({id:i.id,productId:i.product_id,name:i.product_name,description:'',artwork:'regional',unitPriceCents:i.unit_price_cents,quantity:i.quantity,addOns:JSON.parse(i.add_ons_json),note:i.note})),
    events:rows('SELECT * FROM order_events WHERE order_id=? ORDER BY occurred_at, rowid',id).map(e=>({status:e.status,previousStatus:e.previous_status,eventType:e.event_type,occurredAt:e.occurred_at,responsible:e.responsible,note:e.note||undefined}))};
  if (result.cancellationRequestAt) result.cancellationRequestId = pendingId(o);
  return result;
}

function pendingId(order) {
  // Legado sem evento tipado mantém a data original como identificador.
  return db.prepare(`SELECT id FROM order_events WHERE order_id=? AND occurred_at=?
    AND event_type='cancellation_requested' ORDER BY rowid DESC LIMIT 1`)
    .get(order.id, order.cancellation_request_at)?.id ?? order.cancellation_request_at;
}
function listOrders(u){let ids;if(u.role==='merchant')ids=rows('SELECT id FROM orders WHERE establishment_id=? ORDER BY created_at DESC',u.establishmentId);else if(u.role==='customer')ids=rows('SELECT id FROM orders WHERE customer_id=? ORDER BY created_at DESC',u.sub);else return [];return ids.map(x=>orderById(x.id));}

// Nenhuma espera assíncrona entre aquisição do bloqueio e COMMIT.
function writeOrder(session, operation) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const user = db.prepare('SELECT id, name, role, establishment_id FROM users WHERE id=?').get(session.sub);
    if (!user || user.role !== session.role || user.establishment_id !== session.establishmentId) {
      orderError(403, 'Acesso não autorizado.');
    }
    const orderId = operation(user);
    const result = orderById(orderId);
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function recordEvent(orderId, status, time, user, note = '', previous = null, type = 'created') {
  db.prepare(`INSERT INTO order_events(id,order_id,status,occurred_at,responsible,note,previous_status,actor_id,event_type)
    VALUES(?,?,?,?,?,?,?,?,?)`).run(randomUUID(), orderId, status, time, user.name, note, previous, user.id, type);
}

// Sob BEGIN IMMEDIATE, outro escritor não pode reservar o mesmo código.
// Mantém o formato existente e avança em caso de colisão, inclusive na virada.
function allocateDisplayId() {
  const exists = db.prepare('SELECT 1 FROM orders WHERE display_id=?');
  const space = 10_000_000;
  const start = Date.now() % space;
  for (let offset = 0; offset < space; offset++) {
    const code = 'PT-' + String((start + offset) % space).padStart(7, '0');
    if (!exists.get(code)) return code;
  }
  orderError(503, 'Não há código de pedido disponível.');
}

function createOrder(user, body) {
  const store = db.prepare('SELECT * FROM establishments WHERE id=? AND is_open=1').get(clean(body?.establishmentId, 100));
  if (!store) orderError(400, 'Estabelecimento indisponível.');
  const { items, paymentAgreement } = body;
  const address = orderAddress(body.address, user.id);
  if (!['at_delivery', 'agree_with_establishment'].includes(paymentAgreement)) {
    orderError(400, 'Selecione uma forma de pagamento acordada diretamente.');
  }
  if (!Array.isArray(items) || !items.length || items.length > 30) {
    orderError(400, 'Adicione produtos disponíveis de uma única loja.');
  }

  let subtotal = 0;
  const findProduct = db.prepare('SELECT * FROM products WHERE id=? AND establishment_id=? AND available=1 AND archived=0');
  const lines = items.map(item => {
    const product = findProduct.get(clean(item?.productId, 100), store.id);
    const quantity = item?.quantity;
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      orderError(400, 'Confira os itens e quantidades do pedido.');
    }
    const allowed = JSON.parse(product.add_ons_json);
    const options = item.addOns === undefined ? [] : item.addOns;
    if (!Array.isArray(options) || options.length > allowed.length) orderError(400, 'Adicionais inválidos.');
    const chosen = options.map(addOn => allowed.find(option => option.id === addOn?.id));
    if (chosen.includes(undefined) || new Set(chosen).size !== chosen.length) orderError(400, 'Adicionais inválidos.');
    const extras = chosen.reduce((sum, option) => sum + option.priceCents, 0);
    subtotal += (product.price_cents + extras) * quantity;
    if (!Number.isSafeInteger(subtotal + store.delivery_fee_cents)) orderError(400, 'Total inválido.');
    return { product, quantity, chosen, note: clean(item.note, 300) };
  });
  if (body.expectedTotalCents !== undefined && body.expectedTotalCents !== subtotal + store.delivery_fee_cents) {
    orderError(409, 'Os preços mudaram. Atualize a sacola e confira o total antes de confirmar.');
  }
  if (subtotal < store.min_order_cents) {
    orderError(400, 'Pedido mínimo: ' + (store.min_order_cents / 100).toFixed(2) + '.');
  }
  const time = new Date().toISOString();
  const id = randomUUID();
  const code = allocateDisplayId();
  db.prepare(`INSERT INTO orders(id,display_id,customer_id,establishment_id,address_json,payment_agreement,
    delivery_fee_cents,subtotal_cents,total_cents,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, code, user.id, store.id, JSON.stringify(address), paymentAgreement, store.delivery_fee_cents,
      subtotal, subtotal + store.delivery_fee_cents, 'received', time, time);
  const insertItem = db.prepare(`INSERT INTO order_items(id,order_id,product_id,product_name,unit_price_cents,
    quantity,add_ons_json,note) VALUES(?,?,?,?,?,?,?,?)`);
  for (const { product, quantity, chosen, note } of lines) {
    insertItem.run(randomUUID(), id, product.id, product.name, product.price_cents, quantity, JSON.stringify(chosen), note);
  }
  recordEvent(id, 'received', time, user);
  return id;
}

function authorizedOrder(id, user) {
  const order = db.prepare('SELECT * FROM orders WHERE id=?').get(id);
  if (order && user.role === 'customer' && order.customer_id === user.sub) return order;
  if (order && user.role === 'merchant' && order.establishment_id === user.establishmentId) return order;
  orderError(404, 'Pedido não encontrado.');
}

const nextStatus = { received: 'preparing', preparing: 'out_for_delivery', out_for_delivery: 'delivered' };

function updateOrder(user, session, id, action, body) {
  const order = authorizedOrder(id, session);
  const time = new Date().toISOString();
  let status;
  let note = '';
  if (action === 'cancellation-request') {
    if (order.status !== 'preparing' || order.cancellation_request_at) {
      orderError(400, 'Não foi possível registrar esta solicitação.');
    }
    const result = db.prepare(`UPDATE orders SET cancellation_request_at=?, updated_at=?
      WHERE id=? AND status='preparing' AND cancellation_request_at IS NULL`).run(time, time, id);
    if (!result.changes) orderError(409, 'O pedido já foi atualizado.');
    recordEvent(id, 'preparing', time, user, 'Solicitação de cancelamento enviada para avaliação.', order.status, 'cancellation_requested');
    return id;
  }
  if (action === 'cancellation-decision') {
    if (!['accept','reject'].includes(body.decision) || typeof body.requestId !== 'string' || !body.requestId) {
      orderError(400, 'Informe a solicitação e uma decisão válida.');
    }
    if (order.status !== 'preparing' || !order.cancellation_request_at || body.requestId !== pendingId(order)) {
      orderError(409, 'Esta solicitação não está mais em análise. Atualize a lista.');
    }
    const accepted = body.decision === 'accept';
    status = accepted ? 'cancelled' : 'preparing';
    const result = db.prepare(`UPDATE orders SET status=?, updated_at=?, cancellation_request_at=NULL
      WHERE id=? AND status='preparing' AND cancellation_request_at=?`)
      .run(status, time, id, order.cancellation_request_at);
    if (!result.changes) orderError(409, 'Solicitação já atualizada.');
    recordEvent(id, status, time, user,
      accepted ? 'A loja aceitou o cancelamento.' : 'A loja recusou o cancelamento. O preparo continua.',
      order.status, accepted ? 'cancellation_accepted' : 'cancellation_rejected');
    return id;
  }
  if (action === 'status') {
    status = body?.status;
    if (!status || nextStatus[order.status] !== status) {
      orderError(400, 'Esta transição de status não é permitida.');
    }
    note = clean(body.note, 300);
  } else {
    if (order.status !== 'received') orderError(400, 'O pedido não está mais em recebimento.');
    status = action === 'refuse' ? 'refused' : 'cancelled';
    note = action === 'refuse' ? 'Pedido recusado pelo estabelecimento.' : 'Pedido cancelado pelo cliente.';
  }
  if (order.status === 'preparing' && order.cancellation_request_at) {
    recordEvent(id, order.status, time, user,
      'Análise encerrada com a saída para entrega. Trate o cancelamento diretamente com a loja.',
      order.status, 'cancellation_closed');
  }
  const result = db.prepare('UPDATE orders SET status=?, updated_at=?, cancellation_request_at=NULL WHERE id=? AND status=?')
    .run(status, time, id, order.status);
  if (!result.changes) orderError(409, 'O pedido já foi atualizado.');
  recordEvent(id, status, time, user, note, order.status, action === 'status' ? 'status_changed' : status);
  return id;
}

export function orders({ req, res, session, id, action, body }) {
  if (req.method === 'GET') {
    if (!id) return send(res, 200, listOrders(session));
    authorizedOrder(id, session);
    return send(res, 200, orderById(id));
  }
  if (req.method === 'POST') return send(res, 201, writeOrder(session, user => createOrder(user, body)));
  return send(res, 200, writeOrder(session, user => updateOrder(user, session, id, action, body)));
}
