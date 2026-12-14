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
