import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const dataDir = path.join(root, 'data');
export const port = Number(process.env.API_PORT || 3001);
export const secret = process.env.JWT_SECRET || 'development-only-change-this-secret-before-deploying';
export const demoPassword = process.env.DEMO_PASSWORD || 'PertoDemo2026!';
export const environment = process.env.NODE_ENV ?? 'development';
export const isProduction = environment === 'production';
export const seedDemo = environment === 'development' || environment === 'test';
if (isProduction && (!process.env.JWT_SECRET || secret === 'development-only-change-this-secret-before-deploying')) {
  throw new Error('Defina JWT_SECRET antes de iniciar a API em produção.');
}
