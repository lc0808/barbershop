import { mkdir, rm } from 'node:fs/promises';
import { Argon2Hasher } from '../infra/argon2.js';
import { loadEnv } from '../config/env.js';
import { openPglite } from '../infra/db/client.js';
import { BookingRepository } from '../infra/db/BookingRepository.js';
import type { Database } from '../infra/db/client.js';
import { professionals, services } from '../infra/db/schema.js';
import { seedDemo } from '../infra/db/seed.js';

const MINUTE_MS = 60_000;
const STARTED_CUSTOMERS = ['Cliente em atendimento celular', 'Cliente em atendimento desktop'];

/**
 * Grava agendamentos que começaram há 10 minutos (um por viewport do E2E), direto no banco e fora do
 * expediente se preciso, para o E2E do painel conseguir marcar "concluído" com o relógio real.
 */
async function seedStartedBookings(db: Database): Promise<void> {
  const [cut] = await db.select().from(services).limit(1);
  const people = await db
    .select({ id: professionals.id })
    .from(professionals)
    .limit(STARTED_CUSTOMERS.length);
  if (!cut) return;
  const startsAt = Math.floor(Date.now() / (5 * MINUTE_MS)) * 5 * MINUTE_MS - 10 * MINUTE_MS;
  const endsAt = startsAt + cut.durationMin * MINUTE_MS;
  const writer = new BookingRepository(db);
  for (const [index, name] of STARTED_CUSTOMERS.entries()) {
    const professional = people[index];
    if (!professional) continue;
    await writer.insert({
      professionalId: professional.id,
      customer: { phone: `+55119876500${String(90 + index)}`, name },
      services: [cut],
      startsAt,
      endsAt,
      occupiedUntil: endsAt,
      source: 'staff',
      notes: null,
      manageTokenHash: `e2e-started-${index}`,
      createdAt: startsAt,
      phoneLimit: null,
    });
  }
}

/** Recria o PGlite do E2E do zero, popula a barbearia de demonstração (com agendamentos já iniciados) e sobe o servidor. */
async function main(): Promise<void> {
  const env = loadEnv();
  if (env.DATABASE_URL) throw new Error('E2E usa só PGlite local; remova DATABASE_URL');
  await rm(env.PGLITE_DATA_DIR, { recursive: true, force: true });
  await mkdir(env.PGLITE_DATA_DIR, { recursive: true });
  const database = await openPglite(env.PGLITE_DATA_DIR);
  await seedDemo(database.db, { hasher: new Argon2Hasher(), devAdmin: true });
  await seedStartedBookings(database.db);
  await database.close();
  await import('../server.js');
}

await main();
