import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, password } from './server.mjs';
import { issue } from '../api/modules/sessions.mjs';

const registration = { name: 'Cliente', email: 'a@example.invalid', password };
const address = { street: 'Texto', district: 'Centro', number: '2', city: 'Cidade', label: 'Casa', postalCode: '00000000' };

test('origens, método, JSON, tipos, limites e erros seguros', async t => {
  const { url, request, close } = await launch();
  t.after(close);
  const endpoint = url + '/api/auth/register';
  const post = (body, headers = {}) => fetch(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://127.0.0.1:5173', ...headers }, body,
  });
  const data = JSON.stringify(registration);
  assert.equal((await post(data, { Origin: 'https://externo.invalid' })).status, 403);
  assert.equal((await post(data, { Origin: 'null' })).status, 403);
  assert.equal((await fetch(endpoint, { method: 'POST', body: data })).status, 403);
  assert.equal((await post(data, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await post('{')).status, 400);
  assert.equal((await post('null')).status, 400);
  assert.equal((await post('x'.repeat(100001))).status, 413);
  assert.equal((await post(data)).status, 201);
  await request('GET','auth/register',405);
  await request('GET','missing',404);
  await request('GET','orders',401);
  const stores = await request('GET','establishments',200);
  assert.ok(!/owner|salt|hash|token|password|secret/i.test(JSON.stringify(stores.data)));
  assert.equal(stores.headers.get('x-content-type-options'),'nosniff');
  for (const fields of [{name:'x'.repeat(101)}, {phone:{}}, {email:[]}, {password:42}]) {
    const r = await request('POST','auth/register',400,'',{...registration,...fields});
    assert.deepEqual(Object.keys(r.data), ['error']);
  }
});

test('perfis sem escopo e vínculos de loja ausentes ou divergentes são negados', async t => {
  const { db, request, close } = await launch('development');
  t.after(close);
  const a = await request('POST','auth/register',201,'',registration);
  const id = a.data.user.id;
  for (const [role, store] of [['platform_admin',null],['merchant',null],['merchant','quintal-burger']]) {
    db.prepare('UPDATE users SET role=?, establishment_id=? WHERE id=?').run(role,store,id);
    const cookie = issue(db,id).split(';')[0];
    for (const route of ['orders','merchant/products','merchant/profile']) await request('GET',route,403,cookie);
  }
  const email = db.prepare("SELECT email FROM users WHERE establishment_id='quintal-burger' AND role='merchant' AND id<>?").get(id).email;
  const merchant = (await request('POST','auth/login',200,'',{ email,password })).cookie;
  await request('PATCH','merchant/profile',400,merchant,{ establishmentId:'forno-da-vila' });
  await request('PATCH','merchant/profile',400,merchant,{ isOpen:'false' });
  await request('PATCH','merchant/profile',200,merchant,{ description:'Nova descrição' });
  await request('POST','merchant/products',400,merchant,{name:'Nome',description:'Teste',category:'A',priceCents:'501'});
  await request('GET','merchant/profile',401,merchant,undefined,{'X-Perto-User':'outra'});
  await request('PATCH','merchant/profile',403,merchant,{isOpen:false},{Origin:'https://externo.invalid'});
  db.exec("UPDATE establishments SET owner_user_id=NULL WHERE id='quintal-burger'");
  await request('GET','merchant/products',401,merchant);
});

test('endereços por titular, checkout pelo endereço salvo e snapshot imutável', async t => {
  const { request, close } = await launch();
  t.after(close);
  const a = (await request('POST','auth/register',201,'',registration)).cookie;
  const b = (await request('POST','auth/register',201,'',{...registration,email:'b@example.invalid'})).cookie;
  await request('POST','addresses',400,a,{ ...address,city:[] });
  const saved = (await request('POST','addresses',201,a,address)).data;
  const path = 'addresses/' + saved.id;
  assert.deepEqual((await request('GET','addresses',200,b)).data,[]);
  assert.deepEqual((await request('GET','addresses',200,a)).data,[saved]);
  await request('PATCH',path,404,b,address);
  await request('DELETE',path,404,b);
  const body = { establishmentId:'quintal-burger',address:{...saved,street:'Ignorar'},paymentAgreement:'at_delivery',
    items:[{productId:'quintal-smash',quantity:1}] };
  await request('POST','orders',400,b,body);
  const order = (await request('POST','orders',201,a,body)).data;
  await request('PATCH',path,200,a,{...address,city:'Outra'});
  await request('DELETE',path,200,a);
  assert.deepEqual((await request('GET','orders/'+order.id,200,a)).data.address,saved);
});
