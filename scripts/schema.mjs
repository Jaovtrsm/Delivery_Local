// Gera a referência física a partir de migrações reais, sem conexão à base de trabalho.
import { DatabaseSync } from 'node:sqlite';
import { writeFileSync } from 'node:fs';
import { migrate, verify } from '../api/database/migrate.mjs';

const db = new DatabaseSync(':memory:');
try {
  await migrate(db, ':memory:');
  verify(db);
  const ddl = db.prepare("SELECT sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all();
  const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
  const lines = ['erDiagram'];
  const links = [];
  for (const {name} of tables) {
    const cols = db.prepare('SELECT * FROM pragma_table_info(?)').all(name);
    const fks = db.prepare('SELECT * FROM pragma_foreign_key_list(?)').all(name);
    const unique = db.prepare('SELECT * FROM pragma_index_list(?)').all(name)
      .filter(index => index.unique && !index.partial)
      .map(index => db.prepare('SELECT * FROM pragma_index_info(?)').all(index.name))
      .filter(index => index.length === 1).map(index => index[0].name);
    lines.push('  '+name+' {');
    for (const col of cols) {
      const fk=fks.find(key=>key.from===col.name);
      const single=unique.includes(col.name) || col.pk;
      const required=col.notnull || (col.pk && col.type==='INTEGER');
      const keys=[col.pk?'PK':single?'UK':'',fk?'FK':''].filter(Boolean).join(', ');
      lines.push(('    '+col.type+' '+col.name+' '+keys).trimEnd());
      if (fk) links.push('  '+fk.table+' '+(required?'||':'|o')+'--'+(single?'o|':'o{')+' '+name+' : '+col.name);
    }
    lines.push('  }');
  }
  const save=(name,data)=>writeFileSync(new URL('../docs/diagramas/'+name,import.meta.url),data);
  save('er.mmd',[...lines,...links].join('\n')+'\n');
  save('schema.sql',ddl.map(row=>row.sql+';').join('\n\n')+'\n');
  console.log(tables.length+' tabelas, '+links.length+' vínculos');
} finally { db.close(); }
