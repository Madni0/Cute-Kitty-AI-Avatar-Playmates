// Throwaway PostgreSQL for tests. Binds localhost only. Data dir is deleted on start.
import EmbeddedPostgres from 'embedded-postgres';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(here, 'pgdata');
const port = Number(process.env.TEST_PG_PORT || 54329);

fs.rmSync(dataDir, { recursive: true, force: true });

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'postgres',
  password: 'testpw',
  port,
  persistent: false,
});

await pg.initialise();
await pg.start();
await pg.createDatabase('ck_test');
console.log(`PG_READY postgresql://postgres:testpw@127.0.0.1:${port}/ck_test`);

const stop = async () => {
  try { await pg.stop(); } catch {}
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
setInterval(() => {}, 1 << 30);
