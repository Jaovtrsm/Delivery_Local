import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { launch, password } from './server.mjs';
import { revokeUserSessions } from '../api/modules/sessions.mjs';
import { limiter } from '../api/modules/attempts.mjs';

const account = { name: 'Teste', email: 'teste@example.invalid', password };

test('cookie opaco, persistência após reinício, expiração, revogação e adulteração', async t => {
  const { db, request, close } = await launch();
  t.after(close);
  const result = await request('POST', 'auth/register', 201, '', account);
  const { cookie, headers, data: { user } } = result;
  assert.equal(user.role, 'customer');
  const token = cookie.split('=')[1];
  assert.equal(Buffer.from(token, 'base64url').length, 32);
  const session = db.prepare('SELECT * FROM sessions WHERE user_id=?').get(user.id);
  assert.equal(session.token_hash, createHash('sha256').update(token).digest('hex'));
  assert.ok(!JSON.stringify(session).includes(token));
  assert.equal(session.expires_at - session.created_at, 43200000);
  assert.ok(['HttpOnly','Path=/','SameSite=Lax','Max-Age=43200'].every(v => headers.get('set-cookie').includes(v)));
  assert.ok(!headers.get('set-cookie').includes('Secure'));
  const reboot = await launch('test', db);
  t.after(reboot.close);
  assert.equal((await reboot.request('GET','auth/me',200,cookie)).data.user.id, user.id);
  for (const bad of [cookie.slice(0,-1) + (cookie.endsWith('A') ? 'B' : 'A'), 'perto_session=legacy.signature', 'perto_session=' + 'Z'.repeat(43)]) {
    await request('GET','orders',401,bad);
  }
  db.prepare('UPDATE sessions SET created_at=1, expires_at=2 WHERE user_id=?').run(user.id);
  await request('GET','orders',401,cookie);
  const login = async () => (await request('POST','auth/login',200,'',account)).cookie;
  const one = await login();
  const logout = await request('POST','auth/logout',200,one);
  assert.ok(logout.headers.get('set-cookie').includes('Max-Age=0'));
  await request('GET','orders',401,one);
  const two = await login(), three = await login();
  revokeUserSessions(db, user.id);
  for (const old of [two,three]) await request('GET','orders',401,old);
  const last = await login();
  db.prepare("UPDATE users SET role='platform_admin' WHERE id=?").run(user.id);
  await request('GET','orders',401,last);
});

test('produção exige cookie Secure e cadastro não concede privilégios', async t => {
  const { request, close } = await launch('production');
  t.after(close);
  for (const fields of [{role:'platform_admin'}, {establishmentId:'x'}, {role:'merchant'}]) {
    await request('POST','auth/register',400,'',{ ...account, ...fields });
  }
  const created = await request('POST','auth/register',201,'',account);
  assert.ok(created.headers.get('set-cookie').includes('Secure'));
  assert.ok(!/password|salt|token|hash/i.test(JSON.stringify(created.data)));
});

test('limite por conta normalizada e janela recuperável sem espera real', async t => {
  const { request, close } = await launch('test', undefined, { LOGIN_LIMIT: '2' });
  t.after(close);
  for (const email of [account.email, account.email.toUpperCase()]) {
    await request('POST','auth/login',401,'',{ email, password: randomUUID() });
  }
  const limited = await request('POST','auth/login',429,'',account, { 'X-Forwarded-For': '192.0.2.10' });
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  let now = 1;
  const check = limiter(1, 50, () => now);
  const attempt = () => check(account.email, 'local', { setHeader() {} });
  attempt();
  assert.throws(attempt, { status: 429 });
  now += 50;
  assert.doesNotThrow(attempt);
});
