import { afterEach, describe, expect, it } from 'vitest';
import { ANA, BRUNO, CUT, at } from '../support/scenario.js';
import { createTestApp, type TestApp } from '../support/testApp.js';

let ctx: TestApp;

afterEach(async () => {
  await ctx.close();
});

/** Sobe a aplicação e cria um agendamento da Ana na terça às 09:00 local, devolvendo o token. */
async function setupWithBooking(): Promise<string> {
  ctx = await createTestApp();
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/public/bookings',
    payload: {
      serviceIds: [CUT],
      professionalId: ANA,
      startsAt: '2026-12-15T12:00:00.000Z',
      customer: { name: 'Carlos Lima', phone: '11987654321' },
    },
  });
  return response.json().manageToken;
}

/** Faz uma chamada às rotas de gerenciamento. */
function call(method: 'GET' | 'POST', url: string, payload?: object) {
  return ctx.app.inject({ method, url, ...(payload ? { payload } : {}) });
}

/** Horários livres da Ana na terça. */
async function anaSlots(): Promise<string[]> {
  const response = await call('GET', `/public/slots?date=2026-12-15&serviceIds=${CUT}&professionalId=${ANA}`);
  return response.json().slots.map((slot: { startsAt: string }) => slot.startsAt);
}

describe('GET /public/bookings/:token', () => {
  it('mostra o agendamento, o prazo e o telefone mascarado', async () => {
    // Arrange
    const token = await setupWithBooking();

    // Act
    const response = await call('GET', `/public/bookings/${token}`);

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      booking: {
        status: 'confirmed',
        startsAt: '2026-12-15T12:00:00.000Z',
        endsAt: '2026-12-15T12:30:00.000Z',
        professional: { id: ANA, name: 'Ana' },
        services: [{ id: CUT, name: 'Corte', durationMin: 30, priceCents: 4000 }],
        totalPriceCents: 4000,
        customer: { name: 'Carlos Lima', phoneMasked: '(11) 9****-4321' },
        notes: null,
      },
      canChange: true,
      changeDeadline: '2026-12-15T10:00:00.000Z',
      business: { name: 'Barbearia Teste', timeZone: 'America/Sao_Paulo' },
    });
    expect(response.body).not.toContain('98765');
  });

  it('recusa token inválido com NOT_FOUND', async () => {
    // Arrange
    await setupWithBooking();

    // Act
    const response = await call('GET', '/public/bookings/token-falso');

    // Assert
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: { code: 'NOT_FOUND' } });
  });
});

describe('POST /public/bookings/:token/cancel', () => {
  it('cancela, libera o horário e recusa um segundo cancelamento', async () => {
    // Arrange
    const token = await setupWithBooking();

    // Act
    const first = await call('POST', `/public/bookings/${token}/cancel`);
    const second = await call('POST', `/public/bookings/${token}/cancel`);

    // Assert
    expect(first.statusCode).toBe(200);
    expect(first.json()).toMatchObject({ booking: { status: 'cancelled' }, canChange: false });
    expect(await anaSlots()).toContain('2026-12-15T12:00:00.000Z');
    expect(second.statusCode).toBe(409);
    expect(second.json()).toEqual({ error: { code: 'BOOKING_NOT_ACTIVE' } });
  });

  it('recusa cancelar dentro do prazo de 2 horas com CHANGE_WINDOW_CLOSED', async () => {
    // Arrange
    const token = await setupWithBooking();
    ctx.clock.current = at('2026-12-15T10:30Z');

    // Act
    const response = await call('POST', `/public/bookings/${token}/cancel`);

    // Assert
    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ error: { code: 'CHANGE_WINDOW_CLOSED' } });
  });
});

describe('POST /public/bookings/:token/reschedule', () => {
  it('remarca mantendo o token e libera o horário antigo', async () => {
    // Arrange
    const token = await setupWithBooking();

    // Act
    const response = await call('POST', `/public/bookings/${token}/reschedule`, {
      startsAt: '2026-12-15T12:30:00.000Z',
    });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json().booking).toMatchObject({
      startsAt: '2026-12-15T12:30:00.000Z',
      endsAt: '2026-12-15T13:00:00.000Z',
      professional: { id: ANA },
    });
    expect(await anaSlots()).toEqual(['2026-12-15T12:00:00.000Z']);
    expect((await call('GET', `/public/bookings/${token}`)).json().booking.startsAt).toBe(
      '2026-12-15T12:30:00.000Z',
    );
  });

  it('remarca para outro profissional', async () => {
    // Arrange
    const token = await setupWithBooking();

    // Act
    const response = await call('POST', `/public/bookings/${token}/reschedule`, {
      startsAt: '2026-12-15T12:00:00.000Z',
      professionalId: BRUNO,
    });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json().booking.professional).toEqual({ id: BRUNO, name: 'Bruno' });
  });

  it.each([
    ['SLOT_UNAVAILABLE', 409, { startsAt: '2026-12-15T12:07:00.000Z' }],
    ['VALIDATION_ERROR', 400, { startsAt: 'amanhã' }],
    ['VALIDATION_ERROR', 400, { startsAt: '2026-12-15T12:30:00.000Z', professionalId: 'bruno' }],
    [
      'PROFESSIONAL_NOT_FOUND',
      404,
      { startsAt: '2026-12-15T12:30:00.000Z', professionalId: 'a0000000-0000-4000-8000-000000000099' },
    ],
  ])('recusa com %s', async (code, status, payload) => {
    // Arrange
    const token = await setupWithBooking();

    // Act
    const response = await call('POST', `/public/bookings/${token}/reschedule`, payload);

    // Assert
    expect(response.statusCode).toBe(status);
    expect(response.json()).toEqual({ error: { code } });
  });

  it('recusa horário ocupado por outro cliente', async () => {
    // Arrange
    const token = await setupWithBooking();
    await ctx.app.inject({
      method: 'POST',
      url: '/public/bookings',
      payload: {
        serviceIds: [CUT],
        professionalId: ANA,
        startsAt: '2026-12-15T12:30:00.000Z',
        customer: { name: 'Dora Reis', phone: '21987654321' },
      },
    });

    // Act
    const response = await call('POST', `/public/bookings/${token}/reschedule`, {
      startsAt: '2026-12-15T12:30:00.000Z',
    });

    // Assert
    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ error: { code: 'SLOT_UNAVAILABLE' } });
  });

  it('recusa remarcar fora do prazo com CHANGE_WINDOW_CLOSED', async () => {
    // Arrange
    const token = await setupWithBooking();
    ctx.clock.current = at('2026-12-15T11:00Z');

    // Act
    const response = await call('POST', `/public/bookings/${token}/reschedule`, {
      startsAt: '2026-12-15T12:30:00.000Z',
    });

    // Assert
    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ error: { code: 'CHANGE_WINDOW_CLOSED' } });
  });
});

describe('privacidade', () => {
  it('não registra token, nome nem telefone nas rotas de gerenciamento', async () => {
    // Arrange
    const token = await setupWithBooking();

    // Act
    await call('GET', `/public/bookings/${token}`);
    await call('POST', `/public/bookings/${token}/reschedule`, { startsAt: '2026-12-15T12:30:00.000Z' });
    await call('POST', `/public/bookings/${token}/cancel`);

    // Assert
    const logs = ctx.logs.join('\n');
    expect(logs).toContain('Agendamento remarcado');
    expect(logs).toContain('Agendamento cancelado');
    expect(logs).toContain('/public/bookings/:token/cancel');
    for (const secret of [token, 'Carlos', '98765']) expect(logs).not.toContain(secret);
  });
});
