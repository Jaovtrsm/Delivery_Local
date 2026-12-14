import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { DatabaseSync, backup } from 'node:sqlite';
import { existsSync, cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const password = randomUUID();
// Sempre iniciar uma cópia da API, nunca abrir o banco do projeto.
export async function launch(mode = 'test', existing, options = {}) {
  const root = mkdtempSync(join(tmpdir(), 'perto-orders-'));
  if (existing) {
    mkdirSync(join(root, 'data'));
    await backup(existing, join(root, 'data/delivery-local.sqlite'));
  }
  cpSync(new URL('../api/', import.meta.url), join(root, 'api'), { recursive: true });
  const mailer = new URL('../node_modules/nodemailer/', import.meta.url);
  if (mode === 'test' && existsSync(mailer)) {
    cpSync(mailer, join(root, 'node_modules/nodemailer'), { recursive: true });
  }
  // Só o processo filho de teste usa um relógio fixo para forçar colisões.
  const args = mode === 'test' ? ['--import', 'data:text/javascript,Date.now%3D()%3D%3E1800000000000'] : [];
  const child = spawn(process.execPath, [...args, 'api/server.mjs'], {
    cwd: root, windowsHide: true, stdio: ['ignore','pipe','pipe','ipc'],
    env: { SystemRoot: process.env.SystemRoot, API_PORT: '0', NODE_ENV: mode, APP_ORIGIN: 'https://app.example.invalid', DEMO_PASSWORD: password, ...options },
  });
  const mail = [];
  child.on('message', message => mail.push(message));
  const closed = once(child, 'close');
  let db;
  let errors = '';
  child.stderr.on('data', chunk => { errors += chunk; });
  async function close() {
    db?.close();
    child.kill();
    await closed;
    rmSync(root, { recursive: true, maxRetries: 3 });
  }
  try {
    const [message] = await Promise.race([
      (async () => {
        for await (const line of child.stdout) if (String(line).includes('http://')) return [line];
        throw Error('API não iniciou: ' + errors);
      })(),
      new Promise((_, reject) => setTimeout(() => reject(Error('Tempo de inicialização excedido.')), 10000).unref()),
      closed.then(() => { throw Error('API encerrou durante o teste: ' + errors); }),
    ]);
    const url = String(message).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
    db = new DatabaseSync(join(root, 'data/delivery-local.sqlite'));
    async function request(method, path, expected, cookie = '', body, headers = {}) {
      const response = await fetch(url + '/api/' + path, {
        method, headers: { cookie, Origin: 'https://app.example.invalid', 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
      });
      const data = await response.json();
      const allowed = Array.isArray(expected) ? expected : [expected];
      assert.ok(allowed.includes(response.status), method + ' ' + path + ' HTTP ' + response.status + ' ' + (data.error || ''));
      return { data, headers: response.headers, status: response.status, cookie: response.headers.get('set-cookie')?.split(';')[0] };
    }
    return { mail, root, db, request, close, url };
  } catch (error) {
    await close();
    throw error;
  }
}
