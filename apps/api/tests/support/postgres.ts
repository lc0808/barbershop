import postgres from 'postgres';
import { openPostgres, type DatabaseHandle } from '../../src/infra/db/client.js';

export const TEST_DATABASE_URL = process.env['TEST_DATABASE_URL'];

/** Zera o banco de teste (schemas da aplicação e das migrations) e abre uma conexão já migrada. */
export async function openFreshPostgres(url: string): Promise<DatabaseHandle> {
  const admin = postgres(url, { max: 1, onnotice: () => undefined });
  await admin.unsafe(
    'drop schema if exists drizzle cascade; drop schema if exists public cascade; create schema public;',
  );
  await admin.end();
  return openPostgres(url);
}
