import { afterEach, describe, expect, it } from 'vitest';
import { timeOff } from '../../src/infra/db/schema.js';
import { ADMIN_EMAIL, ADMIN_PASSWORD, addStaff, StaffClient } from '../support/staff.js';
import { ANA, BEARD, BRUNO, CUT, at } from '../support/scenario.js';
import { createTestApp, type TestApp } from '../support/testApp.js';

const TUESDAY = '2026-12-15';

let ctx: TestApp;

afterEach(async () => {
  await ctx.close();
});

/** Cria um agendamento pelo site público e devolve o token de gerenciamento. */
async function book(
  professionalId: string,
  startsAt: string,
  serviceIds: string[],
  phone: string,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/public/bookings',
    payload: { serviceIds, professionalId, startsAt, customer: { name: 'Carlos Lima', phone } },
  });
  return response.json().manageToken;
}

/**
 * Terça com: Ana 09:00 (corte + barba, cancelado depois), Ana 09:30 (corte), Bruno 09:00 (corte),
 * bloqueio da Ana 09:45–10:00, bloqueio geral na quarta e um agendamento da Ana na terça seguinte.
 */
async function setup(): Promise<void> {
  ctx = await createTestApp();
  const cancelled = await book(ANA, '2026-12-15T12:00:00.000Z', [CUT, BEARD], '11987654321');
  await ctx.app.inject({ method: 'POST', url: `/public/bookings/${cancelled}/cancel` });
  await book(ANA, '2026-12-15T12:30:00.000Z', [CUT], '11912345678');
  await book(BRUNO, '2026-12-15T12:00:00.000Z', [CUT], '11987654321');
  await book(ANA, '2026-12-22T12:00:00.000Z', [CUT], '11955554444');
  await ctx.db.insert(timeOff).values([
    {
      professionalId: ANA,
      startsAt: at('2026-12-15T12:45Z'),
      endsAt: at('2026-12-15T13:00Z'),
      reason: 'Médico',
    },
    {
      professionalId: null,
      startsAt: at('2026-12-16T03:00Z'),
      endsAt: at('2026-12-17T03:00Z'),
      reason: null,
    },
  ]);
}

/** Cliente logado como admin. */
async function asAdmin(): Promise<StaffClient> {
  await addStaff(ctx.db, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: 'admin' });
  const client = new StaffClient(ctx.app);
  await client.login(ADMIN_EMAIL, ADMIN_PASSWORD);
  return client;
}

/** Cliente logado como a profissional Ana. */
async function asAna(): Promise<StaffClient> {
  await addStaff(ctx.db, {
    email: 'ana@barbearia.com',
    password: 'senha-da-ana',
    role: 'professional',
    professionalId: ANA,
  });
  const client = new StaffClient(ctx.app);
  await client.login('ana@barbearia.com', 'senha-da-ana');
  return client;
}

describe('GET /admin/agenda', () => {
  it('mostra ao admin todas as colunas do dia no fuso do estabelecimento, com o telefone completo', async () => {
    // Arrange
    await setup();
    const admin = await asAdmin();

    // Act
    const response = await admin.request({ method: 'GET', url: `/admin/agenda?date=${TUESDAY}` });

    // Assert
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.date).toBe(TUESDAY);
    expect(body.timeZone).toBe('America/Sao_Paulo');
    expect(body.professionals).toEqual([
      {
        id: ANA,
        name: 'Ana',
        photoUrl: null,
        shifts: [{ start: '09:00', end: '10:00' }],
        timeOff: [
          {
            id: expect.any(String),
            professionalId: ANA,
            startsAt: '2026-12-15T12:45:00.000Z',
            endsAt: '2026-12-15T13:00:00.000Z',
            reason: 'Médico',
          },
        ],
      },
      { id: BRUNO, name: 'Bruno', photoUrl: null, shifts: [{ start: '09:00', end: '10:00' }], timeOff: [] },
    ]);
    expect(
      body.bookings.map((b: { professionalId: string; startsAt: string; status: string }) => [
        b.professionalId,
        b.startsAt,
        b.status,
      ]),
    ).toEqual([
      [BRUNO, '2026-12-15T12:00:00.000Z', 'confirmed'],
      [ANA, '2026-12-15T12:30:00.000Z', 'confirmed'],
      [ANA, '2026-12-15T12:00:00.000Z', 'cancelled'],
    ]);
    expect(body.bookings[1]).toEqual({
      id: expect.any(String),
      professionalId: ANA,
      startsAt: '2026-12-15T12:30:00.000Z',
      endsAt: '2026-12-15T13:00:00.000Z',
      status: 'confirmed',
      source: 'public',
      services: [{ id: CUT, name: 'Corte' }],
      priceCents: 4000,
      customer: { name: 'Carlos Lima', phone: '+5511912345678' },
      notes: null,
      cancelledBy: null,
    });
    expect(body.bookings[2]).toMatchObject({ cancelledBy: 'customer', priceCents: 6500 });
  });

  const BUSINESS_DAY_OFF = {
    id: expect.any(String),
    professionalId: null,
    startsAt: '2026-12-16T03:00:00.000Z',
    endsAt: '2026-12-17T03:00:00.000Z',
    reason: null,
  };

  it('inclui o bloqueio geral do estabelecimento em todas as colunas', async () => {
    // Arrange
    await setup();
    const admin = await asAdmin();

    // Act
    const body = (await admin.request({ method: 'GET', url: '/admin/agenda?date=2026-12-16' })).json();

    // Assert
    expect(body.professionals.map((p: { timeOff: unknown[] }) => p.timeOff)).toEqual([
      [BUSINESS_DAY_OFF],
      [BUSINESS_DAY_OFF],
    ]);
    expect(body.professionals[0].shifts).toEqual([]);
    expect(body.bookings).toEqual([]);
  });

  it('filtra por profissional quando o admin pede', async () => {
    // Arrange
    await setup();
    const admin = await asAdmin();

    // Act
    const body = (
      await admin.request({ method: 'GET', url: `/admin/agenda?date=${TUESDAY}&professionalId=${BRUNO}` })
    ).json();

    // Assert
    expect(body.professionals.map((p: { id: string }) => p.id)).toEqual([BRUNO]);
    expect(body.bookings.map((b: { professionalId: string }) => b.professionalId)).toEqual([BRUNO]);
  });

  it('mostra ao profissional só a própria coluna e recusa a de outro', async () => {
    // Arrange
    await setup();
    const ana = await asAna();

    // Act
    const own = (await ana.request({ method: 'GET', url: `/admin/agenda?date=${TUESDAY}` })).json();
    const other = await ana.request({
      method: 'GET',
      url: `/admin/agenda?date=${TUESDAY}&professionalId=${BRUNO}`,
    });

    // Assert
    expect(own.professionals.map((p: { id: string }) => p.id)).toEqual([ANA]);
    expect(own.bookings.every((b: { professionalId: string }) => b.professionalId === ANA)).toBe(true);
    expect(other.statusCode).toBe(403);
    expect(other.json()).toEqual({ error: { code: 'FORBIDDEN' } });
  });

  it('exige sessão e data válida', async () => {
    // Arrange
    await setup();
    const admin = await asAdmin();

    // Act
    const anonymous = await ctx.app.inject({ method: 'GET', url: `/admin/agenda?date=${TUESDAY}` });
    const invalid = await admin.request({ method: 'GET', url: '/admin/agenda?date=15-12-2026' });

    // Assert
    expect(anonymous.statusCode).toBe(401);
    expect(invalid.json()).toEqual({ error: { code: 'VALIDATION_ERROR' } });
  });
});
