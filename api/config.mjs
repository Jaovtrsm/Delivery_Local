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
