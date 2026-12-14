import { afterEach, describe, expect, it } from 'vitest';
import { ANA, BRUNO, CUT } from '../support/scenario.js';
import { TEST_DATABASE_URL, openFreshPostgres } from '../support/postgres.js';
import { createTestApp, type TestApp } from '../support/testApp.js';

const ROUNDS = 5;

let ctx: TestApp | undefined;

afterEach(async () => {
  await ctx?.close();
  ctx = undefined;
});

/** Sobe a aplicação sobre o Postgres real, com o banco zerado. */
async function setup(url: string): Promise<TestApp> {
  ctx = await createTestApp({ database: await openFreshPostgres(url) });
  return ctx;
}

/** Corpo de agendamento válido com campos sobrescritos. */
function body(overrides: Record<string, unknown> = {}) {
  return {
    serviceIds: [CUT],
    professionalId: ANA,
    startsAt: '2026-12-15T12:00:00.000Z',
    customer: { name: 'Carlos Lima', phone: '11987654321' },
    ...overrides,
  };
}

/** Dispara vários POST /public/bookings ao mesmo tempo e devolve as respostas. */
function postAll(app: TestApp, bodies: object[]) {
  return Promise.all(
    bodies.map((payload) => app.app.inject({ method: 'POST', url: '/public/bookings', payload })),
  );
}

/** Apaga agendamentos e clientes entre as rodadas. */
async function reset(app: TestApp): Promise<void> {
  await app.db.execute('truncate booking_services, bookings, customers cascade');
}

describe.skipIf(!TEST_DATABASE_URL)('concorrência em Postgres real', () => {
  it('três pedidos simultâneos do mesmo telefone respeitam o limite de dois (lock por telefone)', async () => {
    const app = await setup(TEST_DATABASE_URL as string);
    for (let round = 0; round < ROUNDS; round += 1) {
      // Arrange
      await reset(app);

      // Act
      const responses = await postAll(app, [
        body(),
        body({ professionalId: BRUNO }),
        body({ startsAt: '2026-12-15T12:30:00.000Z' }),
      ]);

      // Assert
      expect(responses.map((response) => response.statusCode).sort()).toEqual([201, 201, 409]);
      expect(responses.find((response) => response.statusCode === 409)?.json()).toEqual({
        error: { code: 'BOOKING_LIMIT_REACHED' },
      });
    }
  });

  it('pedidos simultâneos no mesmo horário e profissional: só um é gravado', async () => {
    const app = await setup(TEST_DATABASE_URL as string);
    for (let round = 0; round < ROUNDS; round += 1) {
      // Arrange
      await reset(app);
      const phones = ['11987654321', '21987654321', '31987654321', '41987654321'];

      // Act
      const responses = await postAll(
        app,
        phones.map((phone) => body({ customer: { name: 'Cliente', phone } })),
      );

      // Assert
      expect(responses.filter((response) => response.statusCode === 201)).toHaveLength(1);
      for (const response of responses.filter((item) => item.statusCode !== 201)) {
        expect(['SLOT_TAKEN', 'SLOT_UNAVAILABLE']).toContain(response.json().error.code);
      }
    }
  });

  it('com "qualquer", pedidos simultâneos ocupam profissionais diferentes', async () => {
    const app = await setup(TEST_DATABASE_URL as string);
    for (let round = 0; round < ROUNDS; round += 1) {
      // Arrange
      await reset(app);

      // Act
      const responses = await postAll(app, [
        body({ professionalId: 'any' }),
        body({ professionalId: 'any', customer: { name: 'Dora Reis', phone: '21987654321' } }),
      ]);

      // Assert
      expect(responses.map((response) => response.statusCode)).toEqual([201, 201]);
      const chosen = responses.map((response) => response.json().booking.professional.id).sort();
      expect(chosen).toEqual([ANA, BRUNO].sort());
    }
  });

  it('cancelar e remarcar ao mesmo tempo termina num estado coerente', async () => {
    const app = await setup(TEST_DATABASE_URL as string);
    for (let round = 0; round < ROUNDS; round += 1) {
      // Arrange
      await reset(app);
      const token = (await postAll(app, [body()]))[0]?.json().manageToken as string;

      // Act
      const [cancel, reschedule] = await Promise.all([
        app.app.inject({ method: 'POST', url: `/public/bookings/${token}/cancel` }),
        app.app.inject({
          method: 'POST',
          url: `/public/bookings/${token}/reschedule`,
          payload: { startsAt: '2026-12-15T12:30:00.000Z' },
        }),
      ]);

      // Assert
      const final = (await app.app.inject({ method: 'GET', url: `/public/bookings/${token}` })).json();
      expect(cancel.statusCode).toBe(200);
      expect(final.booking.status).toBe('cancelled');
      if (reschedule.statusCode === 200) {
        expect(final.booking.startsAt).toBe('2026-12-15T12:30:00.000Z');
      } else {
        expect(reschedule.json()).toEqual({ error: { code: 'BOOKING_NOT_ACTIVE' } });
        expect(final.booking.startsAt).toBe('2026-12-15T12:00:00.000Z');
      }
    }
  });

  it('duas remarcações simultâneas para o mesmo horário: só uma vence', async () => {
    const app = await setup(TEST_DATABASE_URL as string);
    for (let round = 0; round < ROUNDS; round += 1) {
      // Arrange
      await reset(app);
      const created = await postAll(app, [
        body(),
        body({ professionalId: BRUNO, customer: { name: 'Dora Reis', phone: '21987654321' } }),
      ]);
      const tokens = created.map((response) => response.json().manageToken as string);

      // Act
      const responses = await Promise.all(
        tokens.map((token) =>
          app.app.inject({
            method: 'POST',
            url: `/public/bookings/${token}/reschedule`,
            payload: { startsAt: '2026-12-15T12:30:00.000Z', professionalId: BRUNO },
          }),
        ),
      );

      // Assert
      expect(responses.filter((response) => response.statusCode === 200)).toHaveLength(1);
      const loser = responses.find((response) => response.statusCode !== 200);
      expect(['SLOT_TAKEN', 'SLOT_UNAVAILABLE']).toContain(loser?.json().error.code);
    }
  });
});
