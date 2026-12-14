import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { dataDir } from '../config.mjs';
import { initialize } from './schema.mjs';
import { seed } from './seeds.mjs';

export let db;
export function rows(sql, ...params) {
  return db.prepare(sql).all(...params);
}

export async function connect() {
  mkdirSync(dataDir, { recursive: true });
  db = new DatabaseSync(path.join(dataDir, 'delivery-local.sqlite'));
  try {
    db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
    initialize(db);
    seed(db);
  } catch (error) {
    db.close();
    throw error;
  }
}
