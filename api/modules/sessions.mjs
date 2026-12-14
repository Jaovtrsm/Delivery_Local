import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { isProduction, sessionMs } from '../config.mjs';

export function digest(token) {
  return createHash('sha256').update(token).digest('hex');
}

function currentHash(req) {
  const token = req.headers.cookie?.split(';').map(x => x.trim())
    .find(x => x.startsWith('perto_session='))?.slice('perto_session='.length);
  return /^[a-zA-Z0-9_-]{43}$/.test(token ?? '') ? digest(token) : null;
}

export function cookie(value = '') {
  return 'perto_session=' + value + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' +
    (value ? sessionMs / 1000 : 0) + (isProduction ? '; Secure' : '');
}

export function issue(db, userId) {
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  db.prepare('INSERT INTO sessions(id,user_id,token_hash,created_at,expires_at) VALUES(?,?,?,?,?)')
    .run(randomUUID(), userId, digest(token), now, now + sessionMs);
  return cookie(token);
}

export function revoke(db, req) {
  const hash = currentHash(req);
  if (hash) db.prepare('UPDATE sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL').run(Date.now(), hash);
}

export function revokeUserSessions(db, userId) {
  return db.prepare('UPDATE sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL').run(Date.now(), userId);
}

export function readSession(db, req) {
  const hash = currentHash(req);
  if (!hash) return null;
  return db.prepare(`SELECT u.principal, u.id, u.name, u.email, u.phone, u.role, u.establishment_id
    FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>?`).get(hash, Date.now()) ?? null;
}
