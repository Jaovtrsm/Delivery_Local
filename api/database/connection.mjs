import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { dataDir } from '../config.mjs';
import { migrate } from './migrate.mjs';
import { seed } from './seeds.mjs';

export let db;
export function rows(sql, ...params) {
  return db.prepare(sql).all(...params);
}

export async function connect() {
  mkdirSync(dataDir, { recursive: true });
  const file = path.join(dataDir, 'delivery-local.sqlite');
  db = new DatabaseSync(file);
  try {
    await migrate(db, file);
    db.exec('PRAGMA journal_mode=WAL; BEGIN IMMEDIATE');
    seed(db);
    db.exec('COMMIT');
  } catch (error) {
    db.close();
    throw error;
  }
}
