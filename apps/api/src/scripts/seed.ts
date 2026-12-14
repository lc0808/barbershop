import { loadEnv } from '../config/env.js';
import { openPglite, openPostgres } from '../infra/db/client.js';
import { seedDemo } from '../infra/db/seed.js';

/** Aplica as migrations e popula a barbearia de demonstração no banco configurado no ambiente. */
async function main(): Promise<void> {
  const env = loadEnv();
  const database = env.DATABASE_URL
    ? await openPostgres(env.DATABASE_URL)
    : await openPglite(env.PGLITE_DATA_DIR);
  const seeded = await seedDemo(database.db);
  await database.close();
  process.stdout.write(
    seeded ? 'Barbearia de demonstração criada.\n' : 'Banco já configurado; nada foi alterado.\n',
  );
}

await main();
