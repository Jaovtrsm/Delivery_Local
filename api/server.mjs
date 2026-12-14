import { createServer } from 'node:http';
import { host, port } from './config.mjs';
import { db, connect } from './database/connection.mjs';
import { app } from './app.mjs';

await connect();
const server = createServer(app);
server.requestTimeout = 15000;
server.once('close', () => db.close());
server.once('error', error => {
  console.error('Falha ao iniciar servidor', error.code);
  process.exitCode = 1;
  server.close();
});
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => server.close());
}
server.listen(port, host, () => console.log(`Pertô API em http://${host}:${server.address().port} (SQLite)`));
