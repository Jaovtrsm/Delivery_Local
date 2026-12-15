import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { launch, password } from './server.mjs';

const person = key => ({ name: 'Teste', email: key + '@example.invalid', password });
async function setup(t, options) {
  const server = await launch('test', undefined, options);
  t.after(server.close);
  const load = file => import(pathToFileURL(join(server.root, 'api', file)).href);
  const { connect, db: unused } = await load('database/connection.mjs');
  assert.equal(unused, undefined);
  await connect();
  const { db } = await load('database/connection.mjs');
  try {
    const { bootstrap } = await load('modules/platform.mjs');
    await bootstrap(person('main'));
    await assert.rejects(bootstrap(person('other')), { status: 409 });
  } finally { db.close(); }
  const post = (path, code, cookie, body) => server.request('POST', path, code, cookie, body);
  const login = async key => (await post('auth/login',200,'',person(key))).cookie;
  return { ...server, post, login, main: await login('main') };
}

test('principal único, criação restrita e perfis sem herança comercial', async t => {
  const { main, request, post, login } = await setup(t);
  const path = 'admin/accounts';
  await post(path,401,'',person('admin'));
  await post('auth/register',400,'',{ ...person('fake'), principal: true });
  await post(path,400,main,{ ...person('fake'), role: 'platform_admin' });
  await post(path,201,main,person('admin'));
  const admin = await login('admin');
  assert.equal((await request('GET','auth/me',200,main)).data.user.principal,true);
  assert.equal((await request('GET','auth/me',200,admin)).data.user.principal,false);
  for (const cookie of [main,admin]) {
    for (const route of ['merchant/profile','addresses','orders']) await request('GET',route,403,cookie);
  }
  await post(path,403,admin,person('fake'));
  const customer = await post('auth/register',201,'',person('client'));
  await post(path,403,customer.cookie,person('fake'));
});

const shop = { ...person('shop'), store: 'Loja teste', document: '12345678909', phone: '85900000000',
  street: 'Rua A', number: '1', district: 'Centro', city: 'Teste', state: 'CE', zip: '60000000' };
const panel = 'admin/applications';
const mine = 'applications';

test('cadastro, isolamento, revisão, decisões concorrentes e persistência', async t => {
  const { request, db, login, main, post } = await setup(t);
  await post('admin/accounts',201,main,person('review'));
  const admin = await login('review');
  for (const bad of [{ phone:'1' },{ street:'' },{ document:'11111111111' },{ zip:'0' },{ password:'' }])
    await post(mine,400,'',{ ...shop, ...bad });
  await post(mine,201,'',shop);
  await post(mine,409,'',{ ...shop,...person('other') });
  await post(mine,201,'',{ ...shop,...person('other'), document:'11222333000181' });
  const cookie = await login('shop');
  const other = await login('other');
  const get = async c => (await request('GET',mine,200,c)).data;
  const [{ applicant }] = await get(cookie);
  assert.equal((await get(other)).length,1);
  assert.notEqual((await get(other))[0].applicant,applicant);
  const client = (await post('auth/register',201,'',person('client'))).cookie;
  for (const c of ['',client,cookie,other]) {
    await request('GET',panel,c ? 403 : 401,c);
    await post(panel,c ? 403 : 401,c,{});
  }
  await request('GET',mine,403,client);
  await request('GET',mine,403,admin);
  const blocked = async () => {
    for (const path of ['orders','addresses','merchant/profile','merchant/products'])
      await request('GET',path,403,cookie);
    await post('admin/accounts',403,cookie,person('fake'));
  };
  await blocked();
  await request('PATCH',mine,409,other,{ ...shop, applicant, revision:1 });
  await request('PATCH',mine,200,cookie,{ ...shop,store:'Editada',revision:1 });
  const rejection = { applicant, status:'rejected', revision:2, reason:'Corrija' };
  await post(panel,409,main,{ ...rejection,revision:1 });
  await post(panel,400,main,{ ...rejection,reason:' ' });
  await post(panel,200,admin,rejection);
  await blocked();
  assert.equal((await get(cookie))[0].history[0].reason,'Corrija');
  await request('PATCH',mine,200,cookie,{ ...shop,revision:3 });
  const approve = { applicant, status:'approved', revision:4 };
  const results = await Promise.all([main,admin].map(c => post(panel,[200,409],c,approve)));
  assert.deepEqual(results.map(r => r.status).sort(),[200,409]);
  await post(panel,409,admin,{ ...rejection,revision:4 });
  await request('GET',mine,401,cookie);
  const merchant = await login('shop');
  await request('GET','merchant/profile',200,merchant);
  await request('GET',panel,403,merchant);
  await post('admin/accounts',403,merchant,person('fake'));
  await request('PATCH',mine,403,merchant,shop);
  assert.equal(db.prepare('SELECT count(*) n FROM establishments WHERE owner_user_id=?').get(applicant).n,1);
  const copy = await launch('test',db);
  t.after(copy.close);
  const list = (await copy.request('GET',panel,200,admin)).data;
  const item = list.find(a => a.applicant === applicant);
  assert.equal(item.status,'approved');
  assert.deepEqual(item.history.map(h => h.status),['approved','rejected']);
  assert.ok(item.history.every(h => h.reviewerId && Date.parse(h.decided)));
});

for (const mode of ['captured','fail']) test('notificações e transporte ' + mode, async t => {
  const { post, login, request, main, mail, db } = await setup(t,{ MAIL_MODE:mode });
  await post(mine,201,'',shop);
  await post(mine,201,'',{ ...shop,...person('other'),document:'11222333000181' });
  const first = await login('shop');
  const other = await login('other');
  const [{ applicant }] = (await request('GET',mine,200,first)).data;
  const body = { applicant,status:'rejected',revision:1,reason:'Revisar' };
  await post(panel,200,main,body);
  await post(panel,409,main,body);
  const owner = await login('shop');
  const path = 'notifications';
  const [notice] = (await request('GET',path,200,owner)).data;
  assert.match(notice.content,/Revisar/);
  assert.equal(notice.read_at,null);
  await request('GET',path,401);
  await request('GET',path,403,main);
  assert.deepEqual((await request('GET',path,200,other)).data,[]);
  await request('PATCH',path,404,other,{decision:notice.decision});
  await request('PATCH',path,200,owner,{decision:notice.decision});
  assert.ok((await request('GET',path,200,first)).data[0].read_at);
  for (let i=0; i<100 && mode==='captured' && !mail.length; i++) await delay(10);
  assert.deepEqual(db.prepare('SELECT result FROM mail_attempts').all().map(r=>r.result),[mode==='fail'?'failed':'captured']);
  assert.equal(mail.length, mode==='fail'?0:1);
  if (mail.length) {
    assert.equal(mail[0].to,shop.email);
    assert.match(mail[0].text,/rejeitado/);
  }
});

const recovery = 'auth/recovery';
const reset = 'auth/reset';

async function recoverToken(server,email) {
  const before = server.mail.length;
  const response = await server.post(recovery,202,'',{ email });
  for (let i=0; i<100 && server.mail.length===before; i++) await delay(10);
  assert.equal(server.mail.length,before+1);
  const link = new URL(server.mail.at(-1).text.split('\n').at(-1));
  assert.equal(link.origin,'https://app.example.invalid');
  assert.equal(link.search,'');
  return { token:link.hash.slice(1), data:response.data };
}

test('RF20 resposta neutra, expiração, adulteração, corrida e revogação', async t => {
  const server = await setup(t,{APP_URL:'https://app.example.invalid'});
  const { post, db, main, login, request } = server;
  const second = await login('main');
  const { email } = person('main');
  const secret = randomUUID();
  const missing = await post(recovery,202,'',{ email:person('absent').email });
  const old = await recoverToken(server,email);
  assert.deepEqual(old.data,missing.data);
  const row = db.prepare('SELECT * FROM password_resets').get();
  assert.equal(row.expires,1800000000000 + 900000);
  assert.ok(!JSON.stringify(row).includes(old.token));
  const expired = await recoverToken(server,email);
  const use = (token,code) => post(reset,code,'',{ token,password:secret });
  await use(old.token,400);
  db.exec('UPDATE password_resets SET expires=1800000000000');
  await use(expired.token,400);
  const { token } = await recoverToken(server,email);
  await post(recovery,429,'',{ email });
  await use('invalid',400);
  await use((token[0]==='a'?'b':'a')+token.slice(1),400);
  await post(reset,400,'',{ token,password:' ' });
  const results = await Promise.all([use(token,[200,400]),use(token,[200,400])]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,400]);
  await use(token,400);
  for (const cookie of [main,second]) await request('GET',panel,401,cookie);
  await post('auth/login',401,'',person('main'));
  await post('auth/login',200,'',{email,password:secret});
  for (let i=0;i<5;i++) await use('invalid',400);
  await use('invalid',429);
});

test('RF19 e RF20 troca de e-mail invalida link e origem externa é negada', async t => {
  const server = await setup(t,{ APP_URL:'https://app.example.invalid' });
  const { request, post, login } = server;
  await post(mine,201,'',shop);
  const owner = await login('shop');
  const { token } = await recoverToken(server,shop.email);
  await request('PATCH',mine,200,owner,{...shop,email:person('new').email,revision:1});
  await post(reset,400,'',{token,password});
  for (const path of [mine,panel,recovery,reset,'admin/accounts'])
    await request('POST',path,403,owner,{}, { Origin:'https://other.invalid' });
});

test('RF19 matriz dos sete perfis e disputa entre decisões opostas', async t => {
  const { main, post, request, login, db, mail } = await setup(t);
  await post('admin/accounts',201,main,person('admin'));
  const admin = await login('admin');
  const client = (await post('auth/register',201,'',person('client'))).cookie;
  await post(mine,201,'',shop);
  const owner = await login('shop');
  const [{ applicant }] = (await request('GET',mine,200,owner)).data;
  const paths = ['addresses','orders','merchant/profile',mine,'notifications',panel];
  async function check(cookie, allowed) {
    for (const [i,path] of paths.entries())
      await request('GET',path,allowed.includes(i) ? 200 : cookie ? 403 : 401,cookie);
  }
  await check('',[]);
  await check(client,[0,1]);
  await check(admin,[5]);
  await check(main,[5]);
  await check(owner,[3,4]);
  await post(panel,200,main,{ applicant,status:'rejected',reason:'Rever',revision:1 });
  await check(owner,[3,4]);
  await request('PATCH',mine,200,owner,{ ...shop,store:'Nova',revision:2 });
  const race = await Promise.all(['approved','rejected'].map(status =>
    post(panel,[200,409],admin,{applicant,status,revision:3,reason:'Rever'})));
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
  if (race[1].status===200) {
    await request('PATCH',mine,200,owner,{ ...shop,revision:4 });
    await post(panel,200,main,{ applicant,status:'approved',revision:5 });
  }
  const merchant = await login('shop');
  await check(merchant,[1,2,3,4]);
  const notices = (await request('GET','notifications',200,merchant)).data;
  assert.equal(notices[0].type,'approved');
  assert.equal(notices.length,db.prepare('SELECT count(*) n FROM decisions').get().n);
  for (let i=0; i<100 && mail.length<notices.length; i++) await delay(10);
  assert.equal(mail.filter(m=>m.text.includes('aprovado')).length,1);
});

test('RF02 · nova loja aprovada entra fechada no catálogo, sem publicar candidaturas', async t => {
  const { request, main, post, login } = await setup(t);
  const stores = async () => (await request('GET', 'establishments', 200)).data;
  const count = (await stores()).length;
  await post(mine, 201, '', shop);
  await post(mine, 201, '', { ...shop, ...person('second'), store: 'Outra', document: '11222333000181' });
  const applications = (await request('GET', panel, 200, main)).data;
  const decide = (name, status) => post(panel, 200, main, {
    applicant: applications.find(a => a.store === name).applicant, status, revision: 1,
    ...(status === 'rejected' ? { reason: 'Rever cadastro' } : {}),
  });
  assert.equal((await stores()).length, count);
  await decide('Outra', 'rejected');
  await decide(shop.store, 'approved');
  const list = await stores();
  assert.equal(list.length, count + 1);
  const last = list.at(-1);
  assert.equal(last.name, shop.store);
  assert.equal(last.open, false);
  assert.deepEqual(last.products, []);
  assert.ok(!list.some(s => s.name === 'Outra'));
  const merchant = await login('shop');
  const product = (await post('merchant/products', 201, merchant, {
    name: 'Açaí', description: 'Tigela', category: 'Frutas', priceCents: 500, available: true,
  })).data;
  const check = async expected => {
    const current = await stores();
    const items = current.find(s => s.id === last.id).products;
    assert.deepEqual(items.map(p => p.id), expected);
    assert.deepEqual((await request('GET', 'products?establishmentId=' + last.id, 200)).data, items);
    assert.equal(current.filter(s => s.products.some(p => p.id === product.id)).length, expected.length);
  };
  await check([product.id]);
  const client = (await post('auth/register', 201, '', person('customer'))).cookie;
  await post('orders', 400, client, { establishmentId: last.id,
    address: { street: 'Rua A', number: '1', city: 'Teste', district: 'Centro' }, paymentAgreement: 'at_delivery',
    items: [{ productId: product.id, quantity: 1, addOns: [] }] });
  const path = 'merchant/products/' + product.id;
  await request('PATCH', path, 200, merchant, { available: false });
  await check([]);
  await request('PATCH', path, 200, merchant, { available: true });
  await check([product.id]);
  await request('DELETE', path, 200, merchant);
  await check([]);
  await request('PATCH', 'merchant/profile', 200, merchant, { isOpen: true });
  assert.ok((await stores()).find(s => s.id === last.id).open);
  assert.deepEqual(await stores(), await stores());
});
