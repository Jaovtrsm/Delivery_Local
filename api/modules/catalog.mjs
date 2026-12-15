import { randomUUID } from 'node:crypto';
import { db, rows } from '../database/connection.mjs';
import { clean, fail, send } from '../http.mjs';

// Lojas legadas já existem sem candidatura. RF08 só materializa uma nova após aprovação.
const publicStore = `NOT EXISTS (
  SELECT 1 FROM applications a WHERE a.applicant = s.owner_user_id AND a.status <> 'approved'
)`;

function productList(storeId, includeUnavailable = false) {
  if (includeUnavailable && !storeId) fail(403, 'Loja não autorizada.');
  const products = includeUnavailable
    ? rows('SELECT * FROM products WHERE establishment_id=? AND archived=0 ORDER BY category,name,id', storeId)
    : rows(`SELECT p.* FROM products p JOIN establishments s ON s.id=p.establishment_id
        WHERE p.archived=0 AND p.available=1 AND ${publicStore}
          ${storeId ? 'AND p.establishment_id=?' : ''}
        ORDER BY p.establishment_id,p.category,p.name,p.id`, ...(storeId ? [storeId] : []));
  return products.map(p => ({
    id: p.id, establishmentId: p.establishment_id, name: p.name, description: p.description,
    priceCents: p.price_cents, category: p.category, available: !!p.available,
    artwork: p.artwork, addOns: JSON.parse(p.add_ons_json),
  }));
}

function mapEstablishment(s, products) {
  return {
    id: s.id, name: s.name, description: s.description, category: s.category, categoryLabel: s.category_label,
    rating: s.rating, reviewCount: s.review_count, deliveryFeeCents: s.delivery_fee_cents,
    minOrderCents: s.min_order_cents, deliveryMin: s.delivery_min, deliveryMax: s.delivery_max,
    distance: s.distance, open: !!s.is_open, isOpen: !!s.is_open, artwork: s.artwork, products,
  };
}

function updateProduct(method, store, id, body) {
  const existing = id && db.prepare('SELECT * FROM products WHERE id=? AND establishment_id=? AND archived=0').get(id, store);
  if (id && !existing) fail(404, 'Produto não encontrado.');
  if (method === 'DELETE') {
    db.prepare('UPDATE products SET available=0, archived=1 WHERE id=? AND establishment_id=?').run(id, store);
    return { ok: true };
  }
  const { name, description, category, priceCents, available, artwork } = {
    name: existing?.name, description: existing?.description, category: existing?.category,
    priceCents: existing?.price_cents, available: existing ? !!existing.available : true, artwork: 'regional', ...body,
  };
  if (!clean(name,100) || !clean(description,500) || !clean(category,50) || typeof available !== 'boolean' ||
      !Number.isSafeInteger(priceCents) || priceCents < 0) fail(400, 'Confira os dados do produto.');
  const fields = [name.trim(), description.trim(), category.trim(), priceCents, Number(available)];
  const key = id ?? randomUUID();
  if (id) {
    db.prepare('UPDATE products SET name=?,description=?,category=?,price_cents=?,available=? WHERE id=? AND establishment_id=? AND archived=0')
      .run(...fields, key, store);
  } else {
    db.prepare('INSERT INTO products(name,description,category,price_cents,available,id,establishment_id,artwork) VALUES(?,?,?,?,?,?,?,?)')
      .run(...fields, key, store, clean(artwork,30));
  }
  return productList(store, true).find(p => p.id === key);
}

export function catalog({ req, res, url, area, id, action, session, body }) {
  if (area === 'establishments') {
    const stores = rows(`SELECT s.* FROM establishments s WHERE ${publicStore}
      ORDER BY s.is_open DESC, s.name COLLATE NOCASE, s.id`);
    const products = Map.groupBy(productList(), product => product.establishmentId);
    return send(res, 200, stores.map(store => mapEstablishment(store, products.get(store.id) ?? [])));
  }
  if (area === 'products') {
    const filter = url.searchParams.get('establishmentId');
    if (filter !== null && !/^[\w-]{1,100}$/.test(filter)) fail(400, 'Identificador inválido.');
    return send(res, 200, productList(filter));
  }
  const store = session.establishmentId;
  if (id === 'profile') {
    const info = db.prepare('SELECT * FROM establishments WHERE id=? AND owner_user_id=?').get(store, session.sub);
    if (!info) fail(403, 'Loja não autorizada.');
    if (req.method === 'PATCH') {
      if (body.description !== undefined) info.description = clean(body.description,500);
      if (body.isOpen !== undefined) {
        if (typeof body.isOpen !== 'boolean') fail(400, 'Disponibilidade inválida.');
        info.is_open = Number(body.isOpen);
      }
      db.prepare('UPDATE establishments SET description=?,is_open=? WHERE id=? AND owner_user_id=?')
        .run(info.description, info.is_open, store, session.sub);
    }
    return send(res, 200, mapEstablishment(info, productList(info.id)));
  }
  if (req.method === 'GET') return send(res, 200, productList(store, true));
  return send(res, req.method === 'POST' ? 201 : 200, updateProduct(req.method, store, action, body));
}
