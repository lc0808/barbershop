import { buildApp } from './app.js';
import { loadEnv } from './config/env.js';
import { openPglite, openPostgres } from './infra/db/client.js';
import { createLogger } from './infra/logger.js';

/**
 * Lê a configuração, abre o banco (Postgres pela URL ou PGlite local), sobe o servidor HTTP
 * e encerra com elegância ao receber sinal de parada.
 */
async function main(): Promise<void> {
  const env = loadEnv();
  const logger = createLogger({ level: env.LOG_LEVEL, pretty: env.NODE_ENV === 'development' });
  const database = env.DATABASE_URL
    ? await openPostgres(env.DATABASE_URL)
    : await openPglite(env.PGLITE_DATA_DIR);
  if (!env.DATABASE_URL)
    logger.warn({ dataDir: env.PGLITE_DATA_DIR }, 'Sem DATABASE_URL: usando PGlite local');

  const app = buildApp({
    db: database.db,
    logger,
    corsOrigins: env.CORS_ORIGIN,
    bookingRateLimit: { max: env.BOOKING_RATE_LIMIT_PER_MIN, timeWindowMs: 60_000 },
    loginRateLimit: { max: env.LOGIN_RATE_LIMIT_PER_MIN, timeWindowMs: 60_000 },
    secureCookies: env.NODE_ENV === 'production',
    trustProxy: env.TRUST_PROXY,
  });

  const shutdown = (): void => {
    void app
      .close()
      .then(() => database.close())
      .then(() => process.exit(0));
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

  await app.listen({ port: env.PORT, host: env.HOST });
}

await main();
