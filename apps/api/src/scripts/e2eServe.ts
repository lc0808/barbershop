import { Argon2Hasher } from '../infra/argon2.js';
import { mkdir, rm } from 'node:fs/promises';
import { loadEnv } from '../config/env.js';
import { openPglite } from '../infra/db/client.js';
import { seedDemo } from '../infra/db/seed.js';

/** Recria o PGlite do E2E do zero, popula a barbearia de demonstração e sobe o servidor. */
async function main(): Promise<void> {
  const env = loadEnv();
  if (env.DATABASE_URL) throw new Error('E2E usa só PGlite local; remova DATABASE_URL');
  await rm(env.PGLITE_DATA_DIR, { recursive: true, force: true });
  await mkdir(env.PGLITE_DATA_DIR, { recursive: true });
  const database = await openPglite(env.PGLITE_DATA_DIR);
  await seedDemo(database.db, { hasher: new Argon2Hasher(), devAdmin: true });
  await database.close();
  await import('../server.js');
}

await main();
