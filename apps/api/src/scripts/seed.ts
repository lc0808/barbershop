import { loadEnv } from '../config/env.js';
import { openPglite, openPostgres } from '../infra/db/client.js';
import { Argon2Hasher } from '../infra/argon2.js';
import { DEV_ADMIN, seedDemo } from '../infra/db/seed.js';

/** Aplica as migrations e popula a barbearia de demonstração; fora de produção, cria também o login de teste do painel. */
async function main(): Promise<void> {
  const env = loadEnv();
  const database = env.DATABASE_URL
    ? await openPostgres(env.DATABASE_URL)
    : await openPglite(env.PGLITE_DATA_DIR);
  const devAdmin = env.NODE_ENV !== 'production';
  const seeded = await seedDemo(database.db, { hasher: new Argon2Hasher(), devAdmin });
  await database.close();
  process.stdout.write(
    seeded ? 'Barbearia de demonstração criada.\n' : 'Banco já configurado; nada foi alterado.\n',
  );
  if (seeded && devAdmin)
    process.stdout.write(`Painel de teste: ${DEV_ADMIN.email} / ${DEV_ADMIN.password}\n`);
}

await main();
