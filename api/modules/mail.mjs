import { db } from '../database/connection.mjs';
import { environment } from '../config.mjs';

export function mailbox(value) {
  return typeof value === 'string' && /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(value);
}

async function transport(message) {
  const env = process.env;
  if (environment === 'test') {
    if (!process.send || env.MAIL_MODE === 'fail') throw Error();
    let captured = message;
    try {
      const { default: nodemailer } = await import('nodemailer');
      const local = nodemailer.createTransport({ jsonTransport: true });
      const { message: serialized } = await local.sendMail(message);
      const parsed = JSON.parse(serialized);
      captured = { to: parsed.to[0].address, text: parsed.text, subject: parsed.subject };
    } catch (error) {
      // Sem pacote no ambiente offline, o teste ainda captura o envelope via IPC.
      if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    }
    process.send(captured);
    return 'captured';
  }
  if (env.MAIL_MODE !== 'smtp') return 'disabled';
  const port = Number(env.SMTP_PORT);
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS || !env.MAIL_FROM ||
      !Number.isInteger(port) || port < 1 || port > 65535 || !['true','false'].includes(env.SMTP_SECURE)) throw Error();
  const { default: nodemailer } = await import('nodemailer');
  const secure = env.SMTP_SECURE === 'true';
  const client = nodemailer.createTransport({
    host: env.SMTP_HOST, port, secure, requireTLS: !secure,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 10000,
    disableFileAccess: true, disableUrlAccess: true,
  });
  await client.sendMail({ ...message, from: env.MAIL_FROM });
  return 'accepted';
}

// O resultado externo é independente da transação da decisão.
export async function deliver(kind, to, subject, text, decision = null) {
  try {
    const { lastInsertRowid } = db.prepare('INSERT INTO mail_attempts(decision,kind,started) VALUES(?,?,?)')
      .run(decision,kind,new Date().toISOString());
    let result = 'failed';
    try {
      // Um único destinatário, inclusive para contas legadas.
      if (mailbox(to))
        result = await transport({ to, subject, text });
    } catch { /* Nunca registrar respostas SMTP ou conteúdo. */ }
    db.prepare('UPDATE mail_attempts SET result=?,finished=? WHERE id=?')
      .run(result,new Date().toISOString(),lastInsertRowid);
  } catch {
    console.error('Não foi possível registrar a tentativa de e-mail.');
  }
}
