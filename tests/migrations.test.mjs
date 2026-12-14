import { auditOrders, sessions, addressBook, principal, applications, notifications, recovery } from '../api/database/versions.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { initialize } from '../api/database/schema.mjs';
import { migrate, verify } from '../api/database/migrate.mjs';

const tables = ['users', 'establishments', 'products', 'orders', 'order_items', 'order_events'];
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'perto-migrate-'));
  const file = join(root, 'test.sqlite');
  const db = new DatabaseSync(file);
  t.after(() => { db.close(); rmSync(root, { recursive: true, maxRetries: 3 }); });
  db.exec('PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0;');
  initialize(db);
  db.exec(`
    INSERT INTO establishments(id,name,description,category,category_label,delivery_fee_cents,min_order_cents,delivery_min,delivery_max)
      VALUES('shop','Teste','Teste','Teste','Teste',500,0,5,10);
    INSERT INTO users VALUES('c','Cliente','a@example.invalid','','salt','hash','customer',NULL,'2026-12-01');
    INSERT INTO products(id,establishment_id,name,description,price_cents,category) VALUES('p','shop','Teste','Teste',500,'Teste');
  `);
  for (const id of ['cancelled','refused','unknown']) {
    db.prepare("INSERT INTO orders VALUES(?,?, 'c','shop','{}','at_delivery',500,500,1000,'cancelled',NULL,'t1','t2')").run(id, 'PT-' + id);
    db.prepare("INSERT INTO order_items VALUES(?,?,'p','Teste',500,1,'[]','')").run(id, id);
    db.prepare("INSERT INTO order_events VALUES(?,?,'received','t1','Cliente','')").run('initial-' + id, id);
    if (id !== 'unknown') db.prepare("INSERT INTO order_events VALUES(?,?,?,'t2','Autor','nota')").run(id, id, id);
  }
  return { db, file, root };
}

function snapshot(db) {
  return tables.map(table => db.prepare('SELECT * FROM ' + table + ' ORDER BY id').all());
}

test('Fase 1 com WAL: backup consistente, recusa comprovada, ambiguidade e reexecução', async t => {
  const { db, file, root } = fixture(t);
  const original = snapshot(db);
  const saved = await migrate(db, file);
  const copy = new DatabaseSync(saved, { readOnly: true });
  try {
    verify(copy);
    assert.deepEqual(snapshot(copy), original);
  } finally {
    copy.close();
  }
  verify(db);
  assert.deepEqual(db.prepare('SELECT version FROM schema_migrations ORDER BY version').all().map(r => r.version), [1,2,3,4,5,6,7,8,9]);
  const migrated = snapshot(db);
  assert.deepEqual(migrated.map(rows => rows.length), original.map(rows => rows.length));
  assert.equal(migrated[3].find(o => o.id === 'refused').status, 'refused');
  assert.equal(db.prepare('SELECT order_id FROM migration_warnings').get().order_id, 'unknown');
  for (const [i, rows] of original.entries()) {
    for (const [j, row] of rows.entries()) {
      for (const [key, value] of Object.entries(row)) {
        const converted = i === 3 && row.id === 'refused' && key === 'status';
        assert.equal(migrated[i][j][key], converted ? 'refused' : value);
      }
    }
  }
  assert.ok(migrated[5].every(event => event.actor_id === null));
  assert.equal(await migrate(db, file), undefined);
  assert.deepEqual(snapshot(db), migrated);
  assert.equal(readdirSync(join(root, 'backups')).filter(n => n.endsWith('.sqlite')).length, 1);
  assert.throws(() => db.exec("UPDATE establishments SET owner_user_id='missing'"), /FOREIGN KEY/);
});

test('falha no DDL reverte tabelas e versões, preserva registros e reativa FK', async t => {
  const { db, file } = fixture(t);
  const original = snapshot(db);
  db.exec('CREATE TABLE sessions(unexpected TEXT)');
  await assert.rejects(migrate(db, file), /already exists/);
  assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys, 1);
  assert.equal(db.prepare("SELECT 1 FROM sqlite_schema WHERE name='schema_migrations'").get(), undefined);
  assert.deepEqual(snapshot(db), original);
  verify(db);
});

test('escritor ativo impede migração e backup', async t => {
  const { db, file, root } = fixture(t);
  const writer = new DatabaseSync(file);
  try {
    writer.exec('BEGIN IMMEDIATE');
    await assert.rejects(migrate(db, file), /locked/);
    assert.ok(!readdirSync(root).includes('backups'));
  } finally {
    writer.close();
  }
});

test('V4 para V9 preserva sessão, endereço e dados anteriores sem inventar decisões', async t => {
  const { db, file } = fixture(t);
  db.exec('PRAGMA foreign_keys=OFF');
  auditOrders(db);
  sessions(db);
  addressBook(db);
  db.exec(`CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
    INSERT INTO schema_migrations VALUES(1,'t'),(2,'t'),(3,'t'),(4,'t');
    INSERT INTO sessions VALUES('s','c',hex(randomblob(32)),1,2,NULL);
    INSERT INTO customer_addresses VALUES('a','c','{}');`);
  const original = snapshot(db);
  const backup = await migrate(db,file);
  assert.ok(backup);
  verify(db);
  for (const account of original[0]) account.principal = 0;
  assert.deepEqual(snapshot(db),original);
  assert.equal(db.prepare('SELECT revoked_at FROM sessions').get().revoked_at,null);
  assert.equal(db.prepare('SELECT customer_id FROM customer_addresses').get().customer_id,'c');
  assert.equal(db.prepare('SELECT count(*) n FROM decisions').get().n,0);
  assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys,1);
  assert.equal(await migrate(db,file),undefined);
});

test('V8 com solicitação pendente em WAL preserva eventos, índice e backup na V9', async t => {
  const { db, file } = fixture(t);
  db.exec('PRAGMA foreign_keys=OFF');
  for (const version of [auditOrders,sessions,addressBook,principal,applications,notifications,recovery]) version(db);
  db.exec(`CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
    INSERT INTO schema_migrations VALUES(1,'t'),(2,'t'),(3,'t'),(4,'t'),(5,'t'),(6,'t'),(7,'t'),(8,'t');
    UPDATE orders SET status='preparing', cancellation_request_at='t3' WHERE id='unknown';
    INSERT INTO order_events VALUES('evt','unknown','preparing','t3','Cliente','','preparing','c','cancellation_requested');`);
  const original = snapshot(db);
  const copy = new DatabaseSync(await migrate(db,file),{readOnly:true});
  try {
    verify(copy);
    assert.deepEqual(snapshot(copy),original);
    assert.deepEqual(snapshot(db),original);
    assert.equal(db.prepare('SELECT max(version) v FROM schema_migrations').get().v,9);
    assert.ok(db.prepare("SELECT 1 FROM sqlite_schema WHERE name='idx_events_order_time'").get());
    verify(db);
  } finally { copy.close(); }
});

test('backup operacional em cópia isolada inclui WAL e não sobrescreve destino', async t => {
  const { cpSync } = await import('node:fs');
  const { spawnSync } = await import('node:child_process');
  const { root,db } = fixture(t);
  const { mkdirSync } = await import('node:fs');
  const { backup } = await import('node:sqlite');
  cpSync(new URL('../api/',import.meta.url),join(root,'api'),{recursive:true});
  mkdirSync(join(root,'scripts'));
  cpSync(new URL('../scripts/backup.mjs',import.meta.url),join(root,'scripts/backup.mjs'));
  mkdirSync(join(root,'data'));
  const path=join(root,'data','delivery-local.sqlite');
  await backup(db,path);
  const live = new DatabaseSync(path);
  try {
    live.exec("PRAGMA journal_mode=WAL; UPDATE products SET name='Confirmado'");
    for (let i=0;i<2;i++) {
      const result=spawnSync(process.execPath,['scripts/backup.mjs',root],{
        windowsHide:true,cwd:root,env:{SystemRoot:process.env.SystemRoot,NODE_ENV:'test'},
      });
      assert.equal(result.status,0);
    }
    const copies=readdirSync(root).filter(d=>d.startsWith('perto-'));
    assert.equal(copies.length,2);
    for (const folder of copies) {
      const copy=new DatabaseSync(join(root,folder,'delivery-local.sqlite'),{readOnly:true});
      try {
        verify(copy);
        assert.deepEqual(snapshot(copy),snapshot(live));
      } finally { copy.close(); }
    }
  } finally { live.close(); }
});
