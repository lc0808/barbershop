import { buildApp } from './app.js';
import { loadEnv } from './config/env.js';

/**
 * Lê a configuração, sobe o servidor HTTP e encerra com elegância ao receber sinal de parada.
 */
async function main(): Promise<void> {
  const env = loadEnv();
  const app = buildApp({
    logger:
      env.NODE_ENV === 'development'
        ? { level: env.LOG_LEVEL, transport: { target: 'pino-pretty' } }
        : { level: env.LOG_LEVEL },
  });

  const shutdown = (): void => {
    void app.close().then(() => process.exit(0));
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

  await app.listen({ port: env.PORT, host: env.HOST });
}

await main();
