import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const recipient = 'loja@example.invalid';
const reason = 'Corrija o endereço da loja.';
const res = { writeHead() {}, end() {} };

// Exercita o caminho SMTP em cópia descartável. O módulo substituto não possui acesso à rede.
async function setup(t, failures = [], secure = true) {
  const root = mkdtempSync(join(tmpdir(), 'perto-mail-'));
  const env = process.env;
  let connection;
  t.after(() => {
    process.env = env;
    connection?.db?.close();
    rmSync(root, { recursive: true, maxRetries: 3 });
  });
  process.env = {
    NODE_ENV: 'production', APP_ORIGIN: 'https://app.example.invalid', MAIL_MODE: 'smtp',
    SMTP_HOST: 'smtp.example.invalid', SMTP_PORT: secure ? '465' : '587', SMTP_SECURE: String(secure),
    SMTP_USER: randomUUID(), SMTP_PASS: randomUUID(), MAIL_FROM: 'origem@example.invalid',
  };
  cpSync(new URL('../api/', import.meta.url), join(root, 'api'), { recursive: true });
  const load = file => import(pathToFileURL(join(root, file)).href);
  mkdirSync(join(root, 'node_modules/nodemailer'), { recursive: true });
  writeFileSync(join(root, 'node_modules/nodemailer/index.js'), 'module.exports = {};');
  const { default: smtp } = await load('node_modules/nodemailer/index.js');
  const sent = [];
  smtp.createTransport = options => ({
    async sendMail(message) {
      sent.push({ options, message });
      const failure = failures.shift();
      if (failure) throw Object.assign(new Error(message.text), failure, {
        response: message.to + message.text, credentials: options.auth,
      });
    },
  });
  const logs = [];
  for (const method of ['warn', 'error', 'info', 'log']) t.mock.method(console, method, (...args) => logs.push(args));
  connection = await load('api/database/connection.mjs');
  await connection.connect();
  const { db } = connection;
  const { deliver } = await load('api/modules/mail.mjs');
  const { decide, inbox } = await load('api/modules/applications.mjs');
  const { recover } = await load('api/modules/recovery.mjs');
  db.exec(`INSERT INTO users(id,name,email,salt,password_hash,role,created_at) VALUES
    ('admin','Admin','admin@example.invalid','salt','hash','platform_admin','2026-12-15'),
    ('shop','Loja','${recipient}','salt','hash','applicant','2026-12-15');
    INSERT INTO applications(applicant,store,document,address,submitted)
      VALUES('shop','Loja','sintético','{}','2026-12-15');`);
  const review = status => decide({ res, session: { sub: 'admin' },
    body: { applicant: 'shop', revision: 1, status, reason } });
  const read = sub => inbox({ res, session: { sub }, req: { method: 'PATCH' }, body: { decision: 1 } });
  const reset = () => recover({ res, req: { socket: { remoteAddress: '127.0.0.1' } }, body: { email: recipient } });
  const send = (to = recipient) => deliver('recovery', to, 'Assunto', randomUUID());
  async function finished(result) {
    const query = db.prepare('SELECT result, finished FROM mail_attempts');
    for (let i = 0; i < 300 && !query.get()?.finished; i++) await delay(10);
    assert.deepEqual(query.all().map(row => row.result), [result]);
    assert.ok(query.get().finished);
  }
  return { db, sent, logs, review, read, reset, send, finished };
}

const timeout = { code: 'ETIMEDOUT', command: 'CONN', timeoutType: 'GREETING_TIMEOUT' };
const temporary = { code: 'EENVELOPE', command: 'RCPT TO', responseCode: 451 };

test('SMTP repete uma recusa temporária de MAIL FROM e encerra após o aceite', async t => {
  const { send, sent, finished } = await setup(t, [{ ...temporary, command: 'MAIL FROM', responseCode: 421 }]);
  await send();
  await finished('accepted');
  assert.equal(sent.length, 2);
});

test('RF10 rejeição em texto simples com motivo e orientação, sem dados do cadastro', async t => {
  const { review, finished, sent } = await setup(t);
  review('rejected');
  await finished('accepted');
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].message, {
    to: recipient, from: 'origem@example.invalid', subject: 'Pertô · Cadastro de estabelecimento',
    text: `Pertô · Cadastro rejeitado.\nMotivo: ${reason}\n\nAcesse a área de cadastro do estabelecimento, corrija os dados e reenvie a solicitação.`,
  });
});

test('RF10 aprovação preservada, limites SMTP e TLS implícito', async t => {
  const { review, finished, sent } = await setup(t);
  review('approved');
  await finished('accepted');
  assert.equal(sent.length, 1);
  const { message, options } = sent[0];
  assert.equal(message.subject, 'Pertô · Cadastro de estabelecimento');
  assert.equal(message.text, 'Cadastro aprovado. Consulte os detalhes na área de cadastro do estabelecimento.');
  assert.deepEqual([options.connectionTimeout, options.greetingTimeout, options.socketTimeout], [15000, 15000, 30000]);
  assert.ok(options.secure && options.disableFileAccess && options.disableUrlAccess);
  assert.notEqual(options.tls?.rejectUnauthorized, false);
});

test('RF20 repete o mesmo link após timeout de conexão, exige STARTTLS e protege o token', async t => {
  const { reset, finished, sent, logs, db } = await setup(t, [{ ...timeout, timeoutType: 'CONNECT_TIMEOUT' }], false);
  reset();
  await finished('accepted');
  assert.equal(sent.length, 2);
  const { message, options } = sent[0];
  assert.ok(!options.secure && options.requireTLS && options.auth.pass === process.env.SMTP_PASS);
  assert.ok(message.text === sent[1].message.text);
  assert.equal(message.subject, 'Pertô · Redefina sua senha');
  assert.ok(message.text.includes('15 minutos') && /https:\/\/app\.example\.invalid\/recuperar-senha#[\w-]{43}$/.test(message.text));
  assert.equal(db.prepare('SELECT count(*) n FROM password_resets').get().n, 1);
  const records = JSON.stringify([logs, db.prepare('SELECT * FROM mail_attempts').all()]);
  for (const value of [process.env.SMTP_USER, process.env.SMTP_PASS, recipient, 'recuperar-senha', message.text.split('#')[1]])
    assert.ok(!records.includes(value));
  assert.ok(JSON.stringify(logs) === JSON.stringify([['mail_attempts', 1, 'timeout', 1]]));
});

test('RF10 leitura durante envio não interrompe a repetição nem duplica decisão ou aviso', async t => {
  const { review, read, finished, sent, db, logs } = await setup(t, [temporary]);
  review('rejected');
  for (let i = 0; i < 100 && !logs.length; i++) await delay(5);
  assert.equal(sent.length, 1);
  assert.equal(db.prepare('SELECT result FROM mail_attempts').get().result, 'pending');
  assert.throws(() => read('other'), { status: 404 });
  read('shop');
  const stamp = db.prepare('SELECT read_at FROM notifications').get().read_at;
  assert.ok(stamp);
  await finished('accepted');
  assert.equal(sent.length, 2);
  assert.deepEqual(sent[0].message, sent[1].message);
  assert.equal(db.prepare('SELECT count(*) n FROM decisions').get().n, 1);
  assert.deepEqual(db.prepare('SELECT read_at FROM notifications').all().map(row => row.read_at), [stamp]);
});

test('RF10 dois timeouts de saudação encerram o envio e preservam a decisão e o aviso', async t => {
  const { review, finished, sent, db, logs } = await setup(t, [timeout, timeout]);
  review('rejected');
  await finished('failed');
  assert.equal(sent.length, 2);
  assert.deepEqual(logs, [['mail_attempts', 1, 'timeout', 1], ['mail_attempts', 1, 'timeout', 2]]);
  assert.equal(db.prepare('SELECT status FROM applications').get().status, 'rejected');
  assert.deepEqual(db.prepare('SELECT reason FROM decisions').all().map(row => row.reason), [reason]);
  assert.deepEqual(db.prepare('SELECT type FROM notifications').all().map(row => row.type), ['rejected']);
});

for (const [label, failure, category] of [
  ['autenticação', { code: 'EAUTH', command: 'AUTH PLAIN', responseCode: 454 }, 'authentication_error'],
  ['destinatário recusado', { ...temporary, responseCode: 550 }, 'recipient_rejected'],
  ['rejeição permanente', { ...temporary, command: 'MAIL FROM', responseCode: 554 }, 'permanent_smtp_error'],
  ['socket após possível aceite', { ...timeout, timeoutType: 'SOCKET_TIMEOUT' }, 'timeout'],
  ['timeout sem fase', { code: 'ETIMEDOUT', command: 'CONN' }, 'timeout'],
  ['sinal de aceite conflitante', { ...temporary, accepted: [recipient] }, 'temporary_smtp_error'],
  ['conexão perdida', { code: 'ECONNECTION', command: 'CONN' }, 'connection_error'],
  ['DATA', { ...temporary, command: 'DATA' }, 'temporary_smtp_error'],
  ['etapa ausente', { code: 'EENVELOPE', responseCode: 451 }, 'temporary_smtp_error'],
  ['erro desconhecido', { code: randomUUID() }, 'unknown_error'],
]) test('SMTP sem repetição e com diagnóstico restrito em caso de ' + label, async t => {
  const { send, finished, sent, logs } = await setup(t, [failure]);
  await send();
  await finished('failed');
  assert.equal(sent.length, 1);
  assert.ok(JSON.stringify(logs) === JSON.stringify([['mail_attempts', 1, category, 1]]));
});

test('SMTP recusa destinatário inválido antes do transporte e mantém o histórico', async t => {
  const { db, send, sent, logs } = await setup(t);
  db.exec("INSERT INTO mail_attempts(kind,started,finished,result) VALUES('recovery','antes','depois','accepted')");
  const history = db.prepare('SELECT * FROM mail_attempts WHERE id=1');
  const previous = history.get();
  await send(recipient + ',' + recipient);
  assert.equal(sent.length, 0);
  assert.deepEqual(history.get(), previous);
  assert.equal(db.prepare('SELECT result FROM mail_attempts WHERE id=2').get().result, 'failed');
  assert.deepEqual(logs, [['mail_attempts', 2, 'recipient_rejected']]);
});
