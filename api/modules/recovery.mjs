import { randomBytes } from 'node:crypto';
import { db } from '../database/connection.mjs';
import { origins, isProduction } from '../config.mjs';
import { fail, send } from '../http.mjs';
import { limiter } from './attempts.mjs';
import { digest } from './sessions.mjs';
import { passwordFields, transaction } from './platform.mjs';
import { deliver } from './mail.mjs';

const requests = limiter(3, 15 * 60_000);
const attempts = limiter(6, 15 * 60_000);
const base = process.env.APP_URL ?? (isProduction ? process.env.APP_ORIGIN : 'http://localhost:5173');
if (base && !origins.has(base)) throw Error('APP_URL deve ser uma origem autorizada.');

export function recover({ req, res, body }) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  requests(email, req.socket.remoteAddress, res);
  send(res,202,{ message:'Se houver uma conta, enviaremos instruções ao e-mail informado.' });
  if (!base || !email || email.length > 160) return;
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  const user = transaction(() => {
    db.prepare('DELETE FROM password_resets WHERE expires<=?').run(now);
    const account = db.prepare('SELECT id,email FROM users WHERE email=?').get(email);
    if (account) db.prepare(`INSERT INTO password_resets(account,token_hash,expires) VALUES(?,?,?)
      ON CONFLICT(account) DO UPDATE SET token_hash=excluded.token_hash, expires=excluded.expires`)
      .run(account.id,digest(token),now + 15 * 60_000);
    return account;
  });
  if (user) void deliver('recovery',user.email,'Pertô · Redefina sua senha',
    'Use em até 15 minutos. Se não solicitou, ignore esta mensagem.\n' + base + '/recuperar-senha#' + token);
}

function invalid() { fail(400,'Link inválido ou expirado. Solicite outro.'); }

export async function reset({ req, res, body }) {
  const token = typeof body.token === 'string' ? body.token : '';
  const key = digest(token);
  attempts(key,req.socket.remoteAddress,res);
  if (!/^[a-zA-Z0-9_-]{43}$/.test(token) ||
      !db.prepare('SELECT 1 FROM password_resets WHERE token_hash=? AND expires>?').get(key,Date.now())) invalid();
  const [salt, hash] = await passwordFields(body.password);
  transaction(() => {
    const row = db.prepare('DELETE FROM password_resets WHERE token_hash=? AND expires>? RETURNING account')
      .get(key,Date.now());
    if (!row) invalid();
    // V3 revoga todas as sessões na alteração do hash.
    db.prepare('UPDATE users SET salt=?, password_hash=? WHERE id=?').run(salt,hash,row.account);
  });
  send(res,200,{ ok:true });
}
