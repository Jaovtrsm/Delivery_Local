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
