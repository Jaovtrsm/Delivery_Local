import { randomUUID } from 'node:crypto';
import { db } from '../database/connection.mjs';
import { clean, fail, send } from '../http.mjs';

export function addressFields(input, full = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail(400, 'Endereço inválido.');
  const fields = {};
  for (const key of ['street', 'number', 'district', 'city', 'postalCode', 'label', 'complement']) {
    if (input[key] !== undefined) fields[key] = clean(input[key]);
    if (!fields[key] && (['street','number','district','city'].includes(key) ||
        (full && ['postalCode','label'].includes(key)))) fail(400, 'Preencha o endereço de entrega.');
  }
  return fields;
}

export function orderAddress(input, customer) {
  if (input?.id === undefined) return addressFields(input);
  const id = clean(input.id, 100);
  const saved = db.prepare('SELECT details FROM customer_addresses WHERE customer_id=? AND id=?').get(customer, id);
  if (!saved) fail(400, 'Selecione um endereço da sua conta.');
  return { ...JSON.parse(saved.details), id };
}

export function addresses({ req, res, session, body, id }) {
  const customer = session.sub;
  if (req.method === 'GET') {
    const rows = db.prepare('SELECT id, details FROM customer_addresses WHERE customer_id=? ORDER BY rowid DESC').all(customer);
    return send(res, 200, rows.map(row => ({ ...JSON.parse(row.details), id: row.id })));
  }
  if (req.method === 'DELETE') {
    const deleted = db.prepare('DELETE FROM customer_addresses WHERE customer_id=? AND id=?').run(customer, id);
    if (!deleted.changes) fail(404, 'Endereço não encontrado.');
    return send(res, 200, { ok: true });
  }
  const details = addressFields(body, true);
  const json = JSON.stringify(details);
  if (req.method === 'POST') {
    const newId = randomUUID();
    db.prepare('INSERT INTO customer_addresses VALUES(?,?,?)').run(newId, customer, json);
    return send(res, 201, { ...details, id: newId });
  }
  const updated = db.prepare('UPDATE customer_addresses SET details=? WHERE id=? AND customer_id=?').run(json, id, customer);
  if (!updated.changes) fail(404, 'Endereço não encontrado.');
  return send(res, 200, { ...details, id });
}
