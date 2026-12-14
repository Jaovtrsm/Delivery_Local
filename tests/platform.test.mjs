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
  assert.deepEqual(db.prepare('SELECT result FROM mail_attempts').all().map(r=>r.result),[mode==='fail'?'failed':'captured']);
  assert.equal(mail.length, mode==='fail'?0:1);
  if (mail.length) {
    assert.equal(mail[0].to,shop.email);
    assert.match(mail[0].text,/rejeitado/);
  }
});
