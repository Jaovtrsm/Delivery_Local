import { setTimeout as delay } from 'node:timers/promises';
import { db } from '../database/connection.mjs';
import { environment } from '../config.mjs';

export function mailbox(value) {
  return typeof value === 'string' && /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(value);
}

async function transport(message) {
  const env = process.env;
  if (environment === 'test') {
    if (!process.send || env.MAIL_MODE === 'fail') throw Error();
    const { default: nodemailer } = await import('nodemailer');
    const local = nodemailer.createTransport({ jsonTransport: true });
    const { message: serialized } = await local.sendMail(message);
    const parsed = JSON.parse(serialized);
    process.send({ to: parsed.to[0].address, text: parsed.text, subject: parsed.subject });
    return 'captured';
  }
  if (env.MAIL_MODE !== 'smtp') return 'disabled';
  const port = Number(env.SMTP_PORT);
  const { default: nodemailer } = await import('nodemailer');
  const secure = env.SMTP_SECURE === 'true';
  const client = nodemailer.createTransport({
    host: env.SMTP_HOST, port, secure, requireTLS: !secure,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000,
    disableFileAccess: true, disableUrlAccess: true,
  });
  await client.sendMail({ ...message, from: env.MAIL_FROM });
  return 'accepted';
}

function diagnose(error) {
  const { code, command, responseCode, timeoutType, permanent, accepted } = error ?? {};
  const canRetry = !permanent && !accepted?.length;
  if (code === 'EAUTH' || /^AUTH\b/.test(command) || [432, 530, 534, 535, 538].includes(responseCode))
    return { category: 'authentication_error' };
  if (Number.isInteger(responseCode) && responseCode >= 500 && responseCode < 600)
    return { category: command === 'RCPT TO' ? 'recipient_rejected' : 'permanent_smtp_error' };
  if (Number.isInteger(responseCode) && responseCode >= 400 && responseCode < 500) {
    const retry = canRetry && code === 'EENVELOPE' && ['MAIL FROM', 'RCPT TO'].includes(command) &&
      [421, 450, 451, 452].includes(responseCode);
    return { category: 'temporary_smtp_error', retry };
  }
  if (code === 'ETIMEDOUT') {
    // O Nodemailer também usa CONN para inatividade do socket após DATA.
    const retry = canRetry && responseCode == null && command === 'CONN' &&
      ['CONNECT_TIMEOUT', 'GREETING_TIMEOUT'].includes(timeoutType);
    return { category: 'timeout', retry };
  }
  if (['ECONNECTION', 'ESOCKET', 'EDNS', 'ETLS', 'ECONNRESET', 'ECONNREFUSED'].includes(code))
    return { category: 'connection_error' };
  return { category: 'unknown_error' };
}

async function sendMessage(id, message) {
  if (!mailbox(message.to)) {
    console.warn('mail_attempts', id, 'recipient_rejected');
    return 'failed';
  }
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return await transport(message);
    } catch (error) {
      const { category, retry } = diagnose(error);
      console.warn('mail_attempts', id, category, attempt);
      if (!retry || attempt === 2) break;
      await delay(500);
    }
  }
  return 'failed';
}

// Uma linha por envio lógico. A repetição não refaz a decisão nem a notificação.
export async function deliver(kind, to, subject, text, decision = null) {
  try {
    const { lastInsertRowid } = db.prepare('INSERT INTO mail_attempts(decision,kind,started) VALUES(?,?,?)')
      .run(decision,kind,new Date().toISOString());
    const result = await sendMessage(lastInsertRowid, { to, subject, text });
    db.prepare('UPDATE mail_attempts SET result=?,finished=? WHERE id=?')
      .run(result,new Date().toISOString(),lastInsertRowid);
  } catch {
    console.error('Não foi possível registrar a tentativa de e-mail.');
  }
}
