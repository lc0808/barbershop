import { afterEach, describe, expect, it } from 'vitest';
import { ADMIN_EMAIL, ADMIN_PASSWORD, addStaff, StaffClient } from '../support/staff.js';
import { ANA, BRUNO, CUT } from '../support/scenario.js';
import { createTestApp, type TestApp } from '../support/testApp.js';

const TUESDAY = '2026-12-15';
const MISSING = '00000000-0000-4000-8000-000000000000';

let ctx: TestApp;
let admin: StaffClient;
let ana: StaffClient;

afterEach(async () => {
  await ctx.close();
});

/** Sobe a API com o admin e a profissional Ana logados. */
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

/** Corpo de um bloqueio de horas na terça. */
function hours(professionalId: string | null, start = '09:00', end = '09:30', reason?: string) {
  return {
    professionalId,
    period: { kind: 'hours', date: TUESDAY, start, end },
    ...(reason ? { reason } : {}),
  };
}

/** Horários livres públicos de um profissional na terça. */
async function publicSlots(professionalId: string): Promise<string[]> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/public/slots?date=${TUESDAY}&serviceIds=${CUT}&professionalId=${professionalId}`,
  });
  return response.json().slots.map((slot: { startsAt: string }) => slot.startsAt);
}

/** Agenda um corte pelo site. */
function book(professionalId: string, startsAt: string) {
  return ctx.app.inject({
    method: 'POST',
    url: '/public/bookings',
    payload: {
      serviceIds: [CUT],
      professionalId,
      startsAt,
      customer: { name: 'Carlos Lima', phone: '11987654321' },
    },
  });
}

describe('POST /admin/time-off', () => {
  it('cria o bloqueio, tira os horários livres e devolve os agendamentos que ficaram dentro', async () => {
    // Arrange
    await setup();
    const booked = await book(ANA, '2026-12-15T12:00:00.000Z');

    // Act
    const response = await admin.request({
      method: 'POST',
      url: '/admin/time-off',
      payload: hours(ANA, '09:00', '09:30', 'Médico'),
    });

    // Assert
    expect(response.statusCode).toBe(201);
    expect(response.json().timeOff).toMatchObject({
      professionalId: ANA,
      startsAt: '2026-12-15T12:00:00.000Z',
      endsAt: '2026-12-15T12:30:00.000Z',
      reason: 'Médico',
    });
    expect(response.json().conflicts.map((item: { id: string }) => item.id)).toEqual([
      booked.json().booking.id,
    ]);
    expect(await publicSlots(ANA)).toEqual(['2026-12-15T12:30:00.000Z']);
    expect(ctx.logs.join('')).toMatch(/"conflicts":1.*Bloqueio criado/);
  });

  it('dias inteiros cobrem o dia local todo', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'POST',
      url: '/admin/time-off',
      payload: { professionalId: null, period: { kind: 'days', from: TUESDAY, to: TUESDAY } },
    });

    // Assert
    expect(response.json().timeOff).toMatchObject({
      professionalId: null,
      startsAt: '2026-12-15T03:00:00.000Z',
      endsAt: '2026-12-16T03:00:00.000Z',
    });
    expect(await publicSlots(BRUNO)).toEqual([]);
  });

  it.each([
    ['trecho invertido', hours(ANA, '10:00', '09:00')],
    ['fora da grade HH:mm', hours(ANA, '9h', '10:00')],
    [
      'intervalo de dias invertido',
      { professionalId: ANA, period: { kind: 'days', from: '2026-12-16', to: TUESDAY } },
    ],
    ['mais de 366 dias', { professionalId: ANA, period: { kind: 'days', from: TUESDAY, to: '2027-12-17' } }],
    ['motivo longo', hours(ANA, '09:00', '09:30', 'x'.repeat(121))],
  ])('recusa %s com VALIDATION_ERROR', async (_label, payload) => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'POST', url: '/admin/time-off', payload });

    // Assert
    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('recusa bloqueio que já terminou', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'POST',
      url: '/admin/time-off',
      payload: { professionalId: ANA, period: { kind: 'days', from: '2026-12-10', to: '2026-12-11' } },
    });

    // Assert
    expect(response.json()).toEqual({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('recusa profissional inexistente', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'POST', url: '/admin/time-off', payload: hours(MISSING) });

    // Assert
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: { code: 'PROFESSIONAL_NOT_FOUND' } });
  });

  it('profissional cria a própria folga, mas não a de outro nem a da barbearia', async () => {
    // Arrange
    await setup();

    // Act
    const own = await ana.request({ method: 'POST', url: '/admin/time-off', payload: hours(ANA) });
    const other = await ana.request({ method: 'POST', url: '/admin/time-off', payload: hours(BRUNO) });
    const business = await ana.request({ method: 'POST', url: '/admin/time-off', payload: hours(null) });

    // Assert
    expect(own.statusCode).toBe(201);
    expect(other.statusCode).toBe(403);
    expect(business.statusCode).toBe(403);
  });
});

describe('POST /admin/time-off/preview', () => {
  it('mostra os instantes e os conflitos sem gravar', async () => {
    // Arrange
    await setup();
    await book(BRUNO, '2026-12-15T12:30:00.000Z');

    // Act
    const response = await admin.request({
      method: 'POST',
      url: '/admin/time-off/preview',
      payload: hours(null, '09:00', '10:00'),
    });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      startsAt: '2026-12-15T12:00:00.000Z',
      endsAt: '2026-12-15T13:00:00.000Z',
    });
    expect(response.json().conflicts).toHaveLength(1);
    expect(await publicSlots(ANA)).toHaveLength(3);
  });
});

describe('GET /admin/time-off', () => {
  it('lista só os que não terminaram; profissional vê os seus e os da barbearia', async () => {
    // Arrange
    await setup();
    for (const payload of [hours(ANA), hours(BRUNO, '09:30', '10:00'), hours(null, '09:30', '10:00')])
      await admin.request({ method: 'POST', url: '/admin/time-off', payload });
    ctx.clock.current = Date.parse('2026-12-15T12:45Z');

    // Act
    const all = await admin.request({ method: 'GET', url: '/admin/time-off' });
    const own = await ana.request({ method: 'GET', url: '/admin/time-off' });

    // Assert
    expect(all.json().timeOff.map((item: { professionalId: string | null }) => item.professionalId)).toEqual([
      BRUNO,
      null,
    ]);
    expect(own.json().timeOff.map((item: { professionalId: string | null }) => item.professionalId)).toEqual([
      null,
    ]);
  });
});

describe('DELETE /admin/time-off/:id', () => {
  it('exclui e devolve os horários livres', async () => {
    // Arrange
    await setup();
    const created = await admin.request({ method: 'POST', url: '/admin/time-off', payload: hours(ANA) });

    // Act
    const response = await admin.request({
      method: 'DELETE',
      url: `/admin/time-off/${created.json().timeOff.id}`,
    });

    // Assert
    expect(response.statusCode).toBe(204);
    expect(await publicSlots(ANA)).toHaveLength(3);
  });

  it('profissional não exclui bloqueio de outro nem da barbearia; id inexistente é NOT_FOUND', async () => {
    // Arrange
    await setup();
    const bruno = await admin.request({ method: 'POST', url: '/admin/time-off', payload: hours(BRUNO) });
    const business = await admin.request({ method: 'POST', url: '/admin/time-off', payload: hours(null) });

    // Act
    const other = await ana.request({ method: 'DELETE', url: `/admin/time-off/${bruno.json().timeOff.id}` });
    const general = await ana.request({
      method: 'DELETE',
      url: `/admin/time-off/${business.json().timeOff.id}`,
    });
    const missing = await admin.request({ method: 'DELETE', url: `/admin/time-off/${MISSING}` });

    // Assert
    expect(other.statusCode).toBe(403);
    expect(general.statusCode).toBe(403);
    expect(missing.statusCode).toBe(404);
  });
});

describe('sem sessão', () => {
  it.each([
    ['GET', '/admin/time-off'],
    ['POST', '/admin/time-off'],
    ['POST', '/admin/time-off/preview'],
    ['DELETE', `/admin/time-off/${MISSING}`],
  ] as const)('%s %s responde 401', async (method, url) => {
    // Arrange
    await setup();

    // Act
    const response = await new StaffClient(ctx.app).request({ method, url, payload: hours(ANA) });

    // Assert
    expect(response.statusCode).toBe(401);
  });
});
