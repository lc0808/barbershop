import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app.js';
import { openPglite, type Database, type DatabaseHandle } from '../../src/infra/db/client.js';
import {
  businessSettings,
  professionalServices,
  professionals,
  services,
  workingHours,
} from '../../src/infra/db/schema.js';
import { createLogger } from '../../src/infra/logger.js';
import { FakeClock, FakeHasher } from './fakes.js';

export const SITE_ORIGIN = 'http://localhost:5173';
import { ANA, BEARD, BRUNO, CUT, at } from './scenario.js';

export interface TestApp {
  app: FastifyInstance;
  db: Database;
  clock: FakeClock;
  logs: string[];
  close(): Promise<void>;
}

/**
 * Grava o cenário padrão no banco: Ana (corte e barba) e Bruno (só corte), terças 09:00–10:00,
 * corte 30 min / R$ 40, barba 15 min / R$ 25, fuso de São Paulo.
 */
export async function seedScenario(db: Database): Promise<void> {
  await db.insert(businessSettings).values({ name: 'Barbearia Teste', timeZone: 'America/Sao_Paulo' });
  await db.insert(services).values([
    { id: CUT, name: 'Corte', durationMin: 30, priceCents: 4000, sortOrder: 1 },
    { id: BEARD, name: 'Barba', durationMin: 15, priceCents: 2500, sortOrder: 2 },
  ]);
  await db.insert(professionals).values([
    { id: ANA, name: 'Ana', sortOrder: 1 },
    { id: BRUNO, name: 'Bruno', sortOrder: 2 },
  ]);
  await db.insert(professionalServices).values([
    { professionalId: ANA, serviceId: CUT },
    { professionalId: ANA, serviceId: BEARD },
    { professionalId: BRUNO, serviceId: CUT },
  ]);
  await db.insert(workingHours).values([
    { professionalId: ANA, weekday: 2, startTime: '09:00', endTime: '10:00' },
    { professionalId: BRUNO, weekday: 2, startTime: '09:00', endTime: '10:00' },
  ]);
}

/**
 * Sobe a aplicação real com o cenário padrão, relógio falso e logs capturados.
 * Usa um PGlite novo, a menos que outro banco (ex.: Postgres real) seja informado.
 */
export async function createTestApp(
  options: {
    rateLimitMax?: number;
    loginRateLimitMax?: number;
    imageRateLimitMax?: number;
    trustProxy?: boolean;
    database?: DatabaseHandle;
  } = {},
): Promise<TestApp> {
  const database = options.database ?? (await openPglite());
  await seedScenario(database.db);
  const logs: string[] = [];
  const destination = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      logs.push(chunk.toString());
      callback();
    },
  });
  const clock = new FakeClock(at('2026-12-14T12:00Z'));
  const app = buildApp({
    db: database.db,
    clock,
    logger: createLogger({ level: 'info', destination }),
    bookingRateLimit: { max: options.rateLimitMax ?? 1000, timeWindowMs: 60_000 },
    loginRateLimit: { max: options.loginRateLimitMax ?? 1000, timeWindowMs: 60_000 },
    imageUploadRateLimit: { max: options.imageRateLimitMax ?? 1000, timeWindowMs: 60_000 },
    corsOrigins: [SITE_ORIGIN],
    passwordHasher: new FakeHasher(),
    trustProxy: options.trustProxy ?? false,
  });
  await app.ready();
  return {
    app,
    db: database.db,
    clock,
    logs,
    close: async () => {
      await app.close();
      await database.close();
    },
  };
}
