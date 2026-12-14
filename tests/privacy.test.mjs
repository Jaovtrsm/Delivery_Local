import test from 'node:test';
import assert from 'node:assert/strict';
import { freshState, purgeLegacyState } from '../src/services/clientStorage.ts';

test('troca de cliente não carrega perfil, endereço, pedidos ou sacola anterior', () => {
  const a = freshState({name:'A',email:'a@example.invalid',phone:'0'});
  for (const key of ['cartItems','orders','addresses','reviews','readNotificationIds','favorites']) a[key].push('privado');
  a.selectedAddressId = 'privado';
  a.cartEstablishmentId = 'privado';
  const b = { name:'B',email:'b@example.invalid',phone:'1' };
  assert.deepEqual(freshState(b,a),freshState(b));
  assert.deepEqual(freshState(undefined,a),freshState());
  const guest = freshState();
  guest.cartItems.push('produto');
  assert.deepEqual(freshState(b,guest).cartItems,['produto']);
});

test('expurgo direcionado não importa o estado local sem titular', () => {
  const storage = new Map([['perto.client.demo.v1','antigo'],['outra-preferencia','mantida']]);
  globalThis.window = { localStorage: { removeItem: key => storage.delete(key) } };
  try {
    purgeLegacyState();
    assert.deepEqual([...storage],[['outra-preferencia','mantida']]);
  } finally {
    delete globalThis.window;
  }
});

test('RF03 troca de loja só com confirmação, soma e limite sem perda da sacola', async () => {
  const { addCartLine } = await import('../src/features/client/cart.ts');
  const state = freshState();
  const add = (shop, quantity, replace=false) => addCartLine(state, {
    id: shop+'-produto', establishmentId: shop, available: true, priceCents: 1200,
  }, quantity, '', [], replace, 'linha');
  state.cartItems = add('A',1).items;
  state.cartEstablishmentId = 'A';
  assert.equal(add('A',19).items[0].quantity,20);
  assert.equal(add('A',20).result,'limit');
  assert.equal(add('B',1).result,'requires-establishment-switch');
  assert.deepEqual(add('B',1,true).items.map(i=>i.productId),['B-produto']);
  assert.equal(state.cartItems[0].productId,'A-produto');
  assert.equal(state.cartItems[0].quantity,1);
});
