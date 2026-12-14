import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const dataDir = path.join(root, 'data');
export const demoPassword = process.env.DEMO_PASSWORD || 'PertoDemo2026!';
export const environment = process.env.NODE_ENV ?? 'development';
export const isProduction = environment === 'production';
// Escuta pública só por configuração explícita no contêiner de produção.
export const host = isProduction && process.env.API_HOST === '0.0.0.0' ? '0.0.0.0' : '127.0.0.1';
export const port = Number(process.env.API_PORT || (isProduction && process.env.PORT) || 3001);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('Porta inválida.');
export const seedDemo = environment === 'development' || environment === 'test';

export const sessionMs = 12 * 60 * 60 * 1000;
export const loginLimit = Number(process.env.LOGIN_LIMIT ?? 8);
export const loginWindow = Number(process.env.LOGIN_WINDOW_MS ?? 300_000);
if (![loginLimit, loginWindow].every(n => Number.isSafeInteger(n) && n > 0)) {
  throw Error('Limites de login inválidos.');
}

export const origins = new Set(isProduction ? [] : [
  'http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3001', 'http://127.0.0.1:3001',
]);
if (process.env.APP_ORIGIN) {
  const url = new URL(process.env.APP_ORIGIN);
  if (url.origin !== process.env.APP_ORIGIN || !['https:', 'http:'].includes(url.protocol) ||
      (isProduction && url.protocol !== 'https:')) throw Error('APP_ORIGIN inválida.');
  origins.add(url.origin);
}

if (!['test', 'development', 'production'].includes(environment)) throw Error('NODE_ENV inválido.');
if (isProduction && (!process.env.APP_ORIGIN ||
    (process.env.APP_URL !== undefined && process.env.APP_URL !== process.env.APP_ORIGIN))) {
  throw Error('Produção exige APP_ORIGIN HTTPS e APP_URL correspondente.');
}
if (environment !== 'test' && !['disabled', 'smtp'].includes(process.env.MAIL_MODE ?? 'disabled')) {
  throw Error('MAIL_MODE inválido.');
}
if (environment !== 'test' && process.env.MAIL_MODE === 'smtp') {
  const { SMTP_HOST, SMTP_USER, SMTP_PASS, MAIL_FROM, SMTP_PORT, SMTP_SECURE } = process.env;
  const portNumber = Number(SMTP_PORT);
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !MAIL_FROM || !Number.isInteger(portNumber) ||
      portNumber < 1 || portNumber > 65535 || !['true', 'false'].includes(SMTP_SECURE)) {
    throw Error('Configuração SMTP incompleta.');
  }
}
