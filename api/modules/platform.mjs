import { randomUUID, randomBytes } from 'node:crypto';
import { mailbox } from './mail.mjs';
import { credentials, hash, authorize } from './auth.mjs';
import { db } from '../database/connection.mjs';
import { fail, send } from '../http.mjs';

export async function passwordFields(password) {
  if (typeof password !== 'string' || password.trim().length < 8 || Buffer.byteLength(password) > 1024)
    fail(400, 'Use pelo menos 8 caracteres na senha.');
  const salt = randomBytes(16).toString('hex');
  return [salt, (await hash(password, salt)).toString('hex')];
}

export function transaction(task) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = task();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function insertAccount(body, fields, role, principal = false) {
  const { email } = credentials(body, true);
  if (!mailbox(email)) fail(400, 'E-mail inválido.');
  if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 100)
    fail(400, 'Informe o nome.');
  const id = randomUUID();
  const result = db.prepare(`INSERT INTO users(id,name,email,phone,salt,password_hash,role,created_at,principal)
    VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`)
    .run(id, body.name.trim(), email, role === 'applicant' ? body.phone : '', ...fields, role, new Date().toISOString(), Number(principal));
  if (!result.changes) fail(409, 'Não foi possível criar a conta. Confira os dados.');
  return id;
}

export async function bootstrap(body) {
  insertAccount(body, await passwordFields(body.password), 'platform_admin', true);
}

export async function createAdmin({ req, res, session, body }) {
  if (!session.principal) fail(403, 'Apenas o administrador principal.');
  const fields = await passwordFields(body.password);
  transaction(() => {
    if (!authorize(req, ['platform_admin']).principal) fail(403, 'Acesso negado.');
    insertAccount(body, fields, 'platform_admin');
  });
  send(res, 201, { ok: true });
}
