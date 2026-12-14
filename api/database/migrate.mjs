import { DatabaseSync, backup } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { basename, dirname, join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { initialize } from './schema.mjs';
import { auditOrders, sessions, addressBook, principal, applications, notifications, recovery, cancellationReview } from './versions.mjs';

const migrations = [initialize, auditOrders, sessions, addressBook, principal, applications, notifications, recovery, cancellationReview];

export function verify(db) {
  if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' ||
      db.prepare('PRAGMA foreign_key_check').get()) {
    throw Error('Inconsistência no banco. Interrompa a inicialização e revise a base.');
  }
}

async function snapshot(file) {
  const dir = join(dirname(file), 'backups');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const target = join(dir, 'pre-migration-' + randomUUID() + '.sqlite');
  // A conexão principal mantém BEGIN IMMEDIATE. A leitura separada inclui o WAL confirmado.
  const source = new DatabaseSync(file, { readOnly: true });
  try {
    await backup(source, target);
  } finally {
    source.close();
  }
  const copy = new DatabaseSync(target, { readOnly: true });
  try {
    verify(copy);
  } finally {
    copy.close();
  }
  console.info('Backup SQLite verificado em data/backups/', basename(target));
  return target;
}

export async function migrate(db, file) {
  // SQLite exige desativar FK antes de BEGIN na reconstrução das tabelas-pai.
  db.exec('PRAGMA foreign_keys=OFF');
  try {
    db.exec('BEGIN IMMEDIATE');
    const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
    const applied = tables.some(t => t.name === 'schema_migrations')
      ? db.prepare('SELECT version FROM schema_migrations ORDER BY version').all() : [];
    if (applied.length > migrations.length || applied.some((row, i) => row.version !== i + 1)) {
      throw Error('Sequência de migrações desconhecida.');
    }
    let backupPath;
    if (applied.length < migrations.length) {
      if (tables.length) {
        if (!tables.some(t => t.name === 'orders')) throw Error('Banco de origem não reconhecido.');
        backupPath = await snapshot(file);
      }
      db.exec('CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)');
      for (let i = applied.length; i < migrations.length; i++) {
        migrations[i](db);
        verify(db);
        db.prepare('INSERT INTO schema_migrations VALUES (?,?)').run(i + 1, new Date().toISOString());
      }
    }
    db.exec('COMMIT');
    return backupPath;
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  } finally {
    db.exec('PRAGMA foreign_keys=ON');
  }
}
