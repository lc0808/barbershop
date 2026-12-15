import { afterEach, describe, expect, it } from 'vitest';
import { ADMIN_EMAIL, ADMIN_PASSWORD, addStaff, StaffClient } from '../support/staff.js';
import { ANA, BRUNO, CUT, at } from '../support/scenario.js';
import { createTestApp, SITE_ORIGIN, type TestApp } from '../support/testApp.js';

const NINE = '2026-12-15T12:00:00.000Z';
const NINE_THIRTY = '2026-12-15T12:30:00.000Z';
const MISSING = '00000000-0000-4000-8000-000000000000';

let ctx: TestApp;
let admin: StaffClient;
let ana: StaffClient;

afterEach(async () => {
  await ctx.close();
});

/** Sobe a API com um admin e a profissional Ana logados. */
async function setup(): Promise<void> {
  ctx = await createTestApp();
  await addStaff(ctx.db, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: 'admin' });
  await addStaff(ctx.db, {
    email: 'ana@barbearia.com',
    password: 'senha-da-ana',
    role: 'professional',
    professionalId: ANA,
  });
  admin = new StaffClient(ctx.app);
  ana = new StaffClient(ctx.app);
  await admin.login(ADMIN_EMAIL, ADMIN_PASSWORD);
  await ana.login('ana@barbearia.com', 'senha-da-ana');
}

/** Cria um agendamento pela equipe. */
function create(client: StaffClient, professionalId: string, startsAt: string, phone = '11987654321') {
  return client.request({
    method: 'POST',
    url: '/admin/bookings',
    payload: {
      serviceIds: [CUT],
      professionalId,
      startsAt,
      customer: { name: 'Carlos Lima', phone },
      notes: 'Cliente antigo',
    },
  });
}

/** Horários livres públicos de um profissional na terça. */
async function publicSlots(professionalId: string): Promise<string[]> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/public/slots?date=2026-12-15&serviceIds=${CUT}&professionalId=${professionalId}`,
  });
  return response.json().slots.map((slot: { startsAt: string }) => slot.startsAt);
}

describe('POST /admin/bookings', () => {
  it('cria pela equipe ignorando a antecedência mínima e o limite por telefone', async () => {
    // Arrange
    await setup();
    for (const startsAt of ['2026-12-15T12:00:00.000Z', '2026-12-15T12:30:00.000Z'])
      await ctx.app.inject({
        method: 'POST',
        url: '/public/bookings',
        payload: {
          serviceIds: [CUT],
          professionalId: BRUNO,
          startsAt,
          customer: { name: 'Carlos Lima', phone: '11987654321' },
        },
      });
    ctx.clock.current = at('2026-12-15T11:45Z');

    // Act
    const response = await create(admin, ANA, NINE);

    // Assert
    expect(response.statusCode).toBe(201);
    expect(response.json().booking).toMatchObject({
      professionalId: ANA,
      startsAt: NINE,
      endsAt: NINE_THIRTY,
      status: 'confirmed',
      source: 'staff',
      services: [{ id: CUT, name: 'Corte' }],
      priceCents: 4000,
      customer: { name: 'Carlos Lima', phone: '+5511987654321' },
      notes: 'Cliente antigo',
    });
    expect(ctx.logs.join('')).not.toContain('987654321');
  });

  it('recusa horário ocupado e fora do expediente', async () => {
    // Arrange
    await setup();
    await create(admin, ANA, NINE);

    // Act
    const taken = await create(admin, ANA, NINE, '11912345678');
    const closed = await create(admin, ANA, '2026-12-15T13:00:00.000Z');

    // Assert
    expect(taken.statusCode).toBe(409);
    expect(taken.json()).toEqual({ error: { code: 'SLOT_UNAVAILABLE' } });
    expect(closed.json()).toEqual({ error: { code: 'SLOT_UNAVAILABLE' } });
  });

  it('deixa o profissional criar só na própria agenda', async () => {
    // Arrange
    await setup();

    // Act
    const own = await create(ana, ANA, NINE);
    const other = await create(ana, BRUNO, NINE);

    // Assert
    expect(own.statusCode).toBe(201);
    expect(other.statusCode).toBe(403);
    expect(other.json()).toEqual({ error: { code: 'FORBIDDEN' } });
  });
});

describe('POST /admin/bookings/:id/cancel', () => {
  it('cancela pela equipe, libera o horário e não cancela duas vezes', async () => {
    // Arrange
    await setup();
    const id = (await create(admin, ANA, NINE)).json().booking.id;

    // Act
    const response = await admin.request({ method: 'POST', url: `/admin/bookings/${id}/cancel` });
    const again = await admin.request({ method: 'POST', url: `/admin/bookings/${id}/cancel` });

    // Assert
    expect(response.json().booking).toMatchObject({ status: 'cancelled', cancelledBy: 'staff' });
    expect(await publicSlots(ANA)).toContain(NINE);
    expect(again.json()).toEqual({ error: { code: 'BOOKING_NOT_ACTIVE' } });
  });

  it('recusa agendamento de outro profissional e id inexistente', async () => {
    // Arrange
    await setup();
    const id = (await create(admin, BRUNO, NINE)).json().booking.id;

    // Act
    const forbidden = await ana.request({ method: 'POST', url: `/admin/bookings/${id}/cancel` });
    const missing = await admin.request({ method: 'POST', url: `/admin/bookings/${MISSING}/cancel` });
    const malformed = await admin.request({ method: 'POST', url: '/admin/bookings/abc/cancel' });

    // Assert
    expect(forbidden.statusCode).toBe(403);
    expect(missing.statusCode).toBe(404);
    expect(malformed.json()).toEqual({ error: { code: 'VALIDATION_ERROR' } });
  });
});

describe('POST /admin/bookings/:id/reschedule', () => {
  it('move o agendamento e libera o horário antigo', async () => {
    // Arrange
    await setup();
    const id = (await create(admin, ANA, NINE)).json().booking.id;

    // Act
    const response = await admin.request({
      method: 'POST',
      url: `/admin/bookings/${id}/reschedule`,
      payload: { startsAt: NINE_THIRTY },
    });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json().booking).toMatchObject({
      startsAt: NINE_THIRTY,
      professionalId: ANA,
      status: 'confirmed',
    });
    expect(await publicSlots(ANA)).toContain(NINE);
  });

  it('recusa horário ocupado de outro profissional e troca proibida ao profissional', async () => {
    // Arrange
    await setup();
    const id = (await create(admin, ANA, NINE)).json().booking.id;
    await create(admin, BRUNO, NINE, '11912345678');

    // Act
    const taken = await admin.request({
      method: 'POST',
      url: `/admin/bookings/${id}/reschedule`,
      payload: { startsAt: NINE, professionalId: BRUNO },
    });
    const forbidden = await ana.request({
      method: 'POST',
      url: `/admin/bookings/${id}/reschedule`,
      payload: { startsAt: NINE_THIRTY, professionalId: BRUNO },
    });

    // Assert
    expect(taken.json()).toEqual({ error: { code: 'SLOT_UNAVAILABLE' } });
    expect(forbidden.statusCode).toBe(403);
  });
});

describe('POST /admin/bookings/:id/status', () => {
  it('só marca concluído ou falta depois do início, e só em agendamento confirmado', async () => {
    // Arrange
    await setup();
    const id = (await create(admin, ANA, NINE)).json().booking.id;
    const early = await admin.request({
      method: 'POST',
      url: `/admin/bookings/${id}/status`,
      payload: { status: 'completed' },
    });
    ctx.clock.current = at('2026-12-15T12:10Z');

    // Act
    const done = await admin.request({
      method: 'POST',
      url: `/admin/bookings/${id}/status`,
      payload: { status: 'completed' },
    });
    const again = await admin.request({
      method: 'POST',
      url: `/admin/bookings/${id}/status`,
      payload: { status: 'no_show' },
    });

    // Assert
    expect(early.statusCode).toBe(409);
    expect(early.json()).toEqual({ error: { code: 'NOT_STARTED' } });
    expect(done.json().booking.status).toBe('completed');
    expect(again.json()).toEqual({ error: { code: 'BOOKING_NOT_ACTIVE' } });
  });
});

describe('rotas do painel sem sessão', () => {
  it.each([
    ['GET', '/admin/auth/me'],
    ['GET', '/admin/agenda?date=2026-12-15'],
    ['GET', `/admin/slots?date=2026-12-15&serviceIds=${MISSING}&professionalId=${MISSING}`],
    ['POST', '/admin/bookings'],
    ['POST', `/admin/bookings/${MISSING}/cancel`],
    ['POST', `/admin/bookings/${MISSING}/reschedule`],
    ['POST', `/admin/bookings/${MISSING}/status`],
  ] as const)('%s %s responde 401', async (method, url) => {
    // Arrange
    ctx = await createTestApp();

    // Act
    const response = await ctx.app.inject({ method, url, headers: { origin: SITE_ORIGIN }, payload: {} });

    // Assert
    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ error: { code: 'UNAUTHENTICATED' } });
  });
});
