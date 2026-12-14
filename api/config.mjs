import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const dataDir = path.join(root, 'data');
export const port = Number(process.env.API_PORT || 3001);
export const demoPassword = process.env.DEMO_PASSWORD || 'PertoDemo2026!';
export const environment = process.env.NODE_ENV ?? 'development';
export const isProduction = environment === 'production';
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
