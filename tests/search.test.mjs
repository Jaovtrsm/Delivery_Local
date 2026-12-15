import test from 'node:test';
import assert from 'node:assert/strict';
import { filterStores } from '../src/features/client/search.ts';

const stores = [
  { name: 'Café', category: 'regional', rating: 4.9, deliveryMax: 35, open: true,
    products: [{ name: 'Pão de queijo', available: true }, { name: 'Pão de sal', available: true }] },
  { name: 'Padaria', category: 'healthy', rating: 4, deliveryMax: 50, open: false,
    products: [{ name: 'PÃO', available: true }, { name: 'Chá', available: false }] },
  { name: 'Loja sem produtos', products: [], open: false },
];
const search = (term, category = '', rating = false, time = 0) =>
  filterStores(stores, term, category, rating, time);

test('RF02 · busca sem acento, termo vazio, loja fechada e cardápio vazio', () => {
  assert.deepEqual(search('  ').map(r => r.store), stores);
  assert.equal(search(' CAFE ')[0].store, stores[0]);
  assert.equal(search('sem produtos')[0].store, stores[2]);
  assert.equal(search('cha').length, 0);
  assert.equal(search('inexistente').length, 0);
});

test('RF02 · vários produtos, uma correspondência por loja e filtros combinados', () => {
  assert.deepEqual(search('pao').map(r => r.match), ['Pão de queijo', 'PÃO']);
  assert.deepEqual(search('pão', 'regional', true, 35).map(r => r.store), [stores[0]]);
  assert.equal(search('pão', 'healthy', true).length, 0);
  assert.equal(search('pao', 'healthy', false, 45).length, 0);
});
