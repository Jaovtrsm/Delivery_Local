import { DatabaseSync, backup } from 'node:sqlite';
import { mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { dataDir } from '../api/config.mjs';
import { verify } from '../api/database/migrate.mjs';

if (process.argv.length !== 3) throw Error('Informe um diretório protegido já existente.');
const source = new DatabaseSync(join(dataDir,'delivery-local.sqlite'), {readOnly:true});
try {
  const dir = mkdtempSync(join(resolve(process.argv[2]), 'perto-'));
  const file = join(dir,'delivery-local.sqlite');
  await backup(source,file);
  const copy = new DatabaseSync(file,{readOnly:true});
  try { verify(copy); } finally { copy.close(); }
  console.info('Cópia SQLite verificada em',dir);
} finally { source.close(); }
