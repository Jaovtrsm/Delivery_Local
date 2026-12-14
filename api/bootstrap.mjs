import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { connect, db } from './database/connection.mjs';
import { bootstrap } from './modules/platform.mjs';

const { stdin, stdout } = process;
const silent = new Writable({ write(_chunk, _encoding, done) { done(); } });
const line = createInterface({ input: stdin, output: silent, terminal: true, historySize: 0 });
try {
  if (!stdin.isTTY || process.argv.length !== 2) throw Error();
  stdout.write('Nome (entrada oculta)\n');
  const name = await line.question('');
  stdout.write('E-mail (entrada oculta)\n');
  const email = await line.question('');
  stdout.write('Senha de 8 ou mais caracteres (entrada oculta)\n');
  const password = await line.question('');
  stdout.write('Repita a senha (entrada oculta)\n');
  if (password !== await line.question('')) throw Error();
  await connect();
  await bootstrap({ name, email, password });
  console.info('Administrador principal criado.');
} catch {
  console.error('Falha no bootstrap. Confira terminal, dados, banco e existência do principal.');
  process.exitCode = 1;
} finally {
  line.close();
  db?.close();
}
