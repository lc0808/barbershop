import { afterEach, describe, expect, it } from 'vitest';
import { ADMIN_EMAIL, ADMIN_PASSWORD, addStaff, StaffClient } from '../support/staff.js';
import { ANA, BRUNO, CUT } from '../support/scenario.js';
import { createTestApp, type TestApp } from '../support/testApp.js';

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

/** Semana com os turnos informados só na terça (2) e folga nos outros dias. */
function tuesdayOnly(shifts: { start: string; end: string }[]) {
  return { days: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, shifts: weekday === 2 ? shifts : [] })) };
}

/** Horários livres públicos de um profissional na terça. */
async function publicSlots(professionalId: string): Promise<string[]> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/public/slots?date=2026-12-15&serviceIds=${CUT}&professionalId=${professionalId}`,
  });
  return response.json().slots.map((slot: { startsAt: string }) => slot.startsAt);
}

/** Agenda um corte da Ana pelo site. */
function book(startsAt: string) {
  return ctx.app.inject({
    method: 'POST',
    url: '/public/bookings',
    payload: {
      serviceIds: [CUT],
      professionalId: ANA,
      startsAt,
      customer: { name: 'Carlos Lima', phone: '11987654321' },
    },
  });
}

describe('GET /admin/professionals/:id/hours', () => {
  it('devolve sempre os 7 dias, com folga como lista vazia', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'GET', url: `/admin/professionals/${ANA}/hours` });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      professionalId: ANA,
      ...tuesdayOnly([{ start: '09:00', end: '10:00' }]),
    });
  });

  it('profissional lê o próprio, mas não o de outro; inexistente é NOT_FOUND', async () => {
    // Arrange
    await setup();

    // Act
    const own = await ana.request({ method: 'GET', url: `/admin/professionals/${ANA}/hours` });
    const other = await ana.request({ method: 'GET', url: `/admin/professionals/${BRUNO}/hours` });
    const missing = await admin.request({ method: 'GET', url: `/admin/professionals/${MISSING}/hours` });

    // Assert
    expect(own.statusCode).toBe(200);
    expect(other.statusCode).toBe(403);
    expect(missing.statusCode).toBe(404);
  });
});

describe('PUT /admin/professionals/:id/hours', () => {
  it('troca a semana, muda os horários livres e lista os agendamentos que ficaram fora', async () => {
    // Arrange
    await setup();
    const outside = await book('2026-12-15T12:00:00.000Z');
    await book('2026-12-15T12:30:00.000Z');

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${ANA}/hours`,
      payload: tuesdayOnly([{ start: '09:30', end: '11:00' }]),
    });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json().days[2]).toEqual({ weekday: 2, shifts: [{ start: '09:30', end: '11:00' }] });
    expect(response.json().conflicts.map((item: { id: string }) => item.id)).toEqual([
      outside.json().booking.id,
    ]);
    expect(await publicSlots(ANA)).toEqual([
      '2026-12-15T13:00:00.000Z',
      '2026-12-15T13:15:00.000Z',
      '2026-12-15T13:30:00.000Z',
    ]);
    expect(ctx.logs.join('')).toMatch(/"conflicts":1.*Expediente alterado/);
  });

  it('aceita expediente até a meia-noite (24:00)', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${ANA}/hours`,
      payload: tuesdayOnly([{ start: '23:00', end: '24:00' }]),
    });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(await publicSlots(ANA)).toEqual([
      '2026-12-16T02:00:00.000Z',
      '2026-12-16T02:15:00.000Z',
      '2026-12-16T02:30:00.000Z',
    ]);
  });

  it.each([
    [
      'turnos sobrepostos',
      tuesdayOnly([
        { start: '09:00', end: '12:00' },
        { start: '11:00', end: '13:00' },
      ]),
    ],
    ['fora da grade de 5 min', tuesdayOnly([{ start: '09:02', end: '12:00' }])],
    ['faltando um dia', { days: tuesdayOnly([]).days.slice(1) }],
    ['horário malformado', tuesdayOnly([{ start: '9:00', end: '12:00' }])],
  ])('recusa %s sem mudar nada', async (_label, payload) => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${ANA}/hours`,
      payload,
    });

    // Assert
    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ error: { code: 'VALIDATION_ERROR' } });
    expect(await publicSlots(ANA)).toHaveLength(3);
  });

  it('só o admin altera; profissional recebe FORBIDDEN mesmo no próprio', async () => {
    // Arrange
    await setup();

    // Act
    const response = await ana.request({
      method: 'PUT',
      url: `/admin/professionals/${ANA}/hours`,
      payload: tuesdayOnly([]),
    });

    // Assert
    expect(response.statusCode).toBe(403);
  });
});

describe('POST /admin/professionals/:id/hours/preview', () => {
  it('lista os que ficariam fora sem gravar', async () => {
    // Arrange
    await setup();
    await book('2026-12-15T12:00:00.000Z');

    // Act
    const response = await admin.request({
      method: 'POST',
      url: `/admin/professionals/${ANA}/hours/preview`,
      payload: tuesdayOnly([]),
    });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json().conflicts).toHaveLength(1);
    expect(await publicSlots(ANA)).toEqual(['2026-12-15T12:30:00.000Z']);
  });
});

describe('sem sessão', () => {
  it.each([
    ['GET', `/admin/professionals/${ANA}/hours`],
    ['PUT', `/admin/professionals/${ANA}/hours`],
    ['POST', `/admin/professionals/${ANA}/hours/preview`],
  ] as const)('%s %s responde 401', async (method, url) => {
    // Arrange
    await setup();

    // Act
    const response = await new StaffClient(ctx.app).request({ method, url, payload: tuesdayOnly([]) });

    // Assert
    expect(response.statusCode).toBe(401);
  });
});
