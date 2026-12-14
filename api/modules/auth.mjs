import { randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { db } from '../database/connection.mjs';
import { fail, send } from '../http.mjs';
import { cookie, issue, readSession, revoke } from './sessions.mjs';
import { mailbox } from './mail.mjs';
import { limiter } from './attempts.mjs';

const checkLimit = limiter();
const derive = promisify(scrypt);
export const hash = (password, salt) => derive(password, salt, 64, { N: 16384, r: 8, p: 1 });
const fakeSalt = randomBytes(16).toString('hex');

function publicUser(u) {
  return { principal: Boolean(u.principal), id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, establishmentId: u.establishment_id };
}

function linked(user) {
  return user.role !== 'merchant' || Boolean(user.establishment_id &&
    db.prepare('SELECT 1 FROM establishments WHERE id=? AND owner_user_id=?').get(user.establishment_id, user.id));
}

export function authorize(req, roles) {
  if (!roles.length) return;
  const user = readSession(db, req);
  if (!user) fail(401, 'Entre para continuar.');
  if (!linked(user) || !roles.includes(user.role)) fail(403, 'Acesso não autorizado.');
  return { principal: Boolean(user.principal), sub: user.id, role: user.role, establishmentId: user.establishment_id };
}

export function credentials(body, register) {
  if (typeof body.email !== 'string' || body.email.length > 160 ||
      typeof body.password !== 'string' || (register && Buffer.byteLength(body.password) > 1024)) {
    fail(400, 'Credenciais inválidas.');
  }
  const email = body.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'E-mail inválido.');
  return { email, password: body.password };
}

export async function account({ req, res, id, body }) {
  if (id === 'logout') {
    revoke(db, req);
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookie() });
  }
  if (id === 'me') {
    const user = readSession(db, req);
    if (!user || !linked(user)) return send(res, 200, { user: null });
    return send(res, 200, { user: publicUser(user) });
  }
  if (['role','establishmentId','establishment_id','admin','isAdmin'].some(field => Object.hasOwn(body, field))) {
    fail(400, 'Campos não permitidos.');
  }
  const register = id === 'register';
  const { email, password } = credentials(body, register);
  let user;
  if (register) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const phone = body.phone ?? '';
    if (!mailbox(email)) fail(400, 'E-mail inválido.');
    if (!name || name.length > 100 || typeof phone !== 'string' || phone.length > 30 || password.trim().length < 8) {
      fail(400, 'Confira nome, telefone e senha de pelo menos 8 caracteres.');
    }
    const salt = randomBytes(16).toString('hex');
    const passwordHash = (await hash(password, salt)).toString('hex');
    user = { id: randomUUID(), name, email, phone: phone.trim(), role: 'customer', establishment_id: null, salt, passwordHash };
  } else {
    const success = checkLimit(email, req.socket.remoteAddress, res);
    const existing = db.prepare('SELECT * FROM users WHERE email=?').get(email);
    const actual = await hash(password, existing?.salt ?? fakeSalt);
    const expected = existing ? Buffer.from(existing.password_hash, 'hex') : Buffer.alloc(64);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual) || !existing) {
      fail(401, 'E-mail ou senha incorretos.');
    }
    user = db.prepare('SELECT * FROM users WHERE id=? AND password_hash=? AND email=?').get(existing.id, existing.password_hash, email);
    if (!user || !linked(user) || (body.access !== undefined && body.access !== user.role &&
        !(body.access === 'store' && ['merchant','applicant'].includes(user.role)))) fail(403, 'Acesso não autorizado.');
    success();
  }
  db.exec('BEGIN IMMEDIATE');
  let header;
  try {
    if (register) {
      const result = db.prepare(`INSERT INTO users(id,name,email,phone,salt,password_hash,role,created_at)
        VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING`)
        .run(user.id, user.name, email, user.phone, user.salt, user.passwordHash, 'customer', new Date().toISOString());
      if (!result.changes) fail(409, 'Não foi possível cadastrar. Confira os dados ou entre na conta.');
    }
    revoke(db, req);
    header = issue(db, user.id);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return send(res, register ? 201 : 200, { user: publicUser(user) }, { 'Set-Cookie': header });
}
