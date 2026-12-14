import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { DomainError } from '../../src/application/errors.js';
import { BookingRepository } from '../../src/infra/db/BookingRepository.js';
import { bookingServices, bookings, customers } from '../../src/infra/db/schema.js';
import { ANA, BEARD, BRUNO, CUT, at } from '../support/scenario.js';
import { createTestApp, type TestApp } from '../support/testApp.js';

const DATE = '2026-12-15';
const UNKNOWN = 'f0000000-0000-4000-8000-000000000099';

let ctx: TestApp;

afterEach(async () => {
  await ctx.close();
});

/** Corpo de agendamento válido (Ana, corte, terça 09:00 local) com campos sobrescritos. */
function bookingBody(overrides: Record<string, unknown> = {}) {
  return {
    serviceIds: [CUT],
    professionalId: ANA,
    startsAt: '2026-12-15T12:00:00.000Z',
    customer: { name: 'Carlos Lima', phone: '(11) 98765-4321' },
    ...overrides,
  };
}

/** Envia um POST /public/bookings. */
function postBooking(body: object) {
  return ctx.app.inject({ method: 'POST', url: '/public/bookings', payload: body });
}

/** Busca os horários livres do dia padrão. */
function getSlots(serviceIds: string, professionalId: string) {
  return ctx.app.inject({
    method: 'GET',
    url: `/public/slots?date=${DATE}&serviceIds=${serviceIds}&professionalId=${professionalId}`,
  });
}

describe('GET /public/slots', () => {
  it('lista os horários livres com os profissionais de cada um', async () => {
    // Arrange
    ctx = await createTestApp();

    // Act
    const response = await getSlots(CUT, 'any');

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      slots: [
        { startsAt: '2026-12-15T12:00:00.000Z', professionalIds: [ANA, BRUNO] },
        { startsAt: '2026-12-15T12:15:00.000Z', professionalIds: [ANA, BRUNO] },
        { startsAt: '2026-12-15T12:30:00.000Z', professionalIds: [ANA, BRUNO] },
      ],
    });
  });

  it.each([
    ['data inválida', `/public/slots?date=15-12-2026&serviceIds=${CUT}&professionalId=any`],
    ['serviço que não é uuid', `/public/slots?date=${DATE}&serviceIds=corte&professionalId=any`],
    ['serviço repetido', `/public/slots?date=${DATE}&serviceIds=${CUT},${CUT}&professionalId=any`],
    ['sem profissional', `/public/slots?date=${DATE}&serviceIds=${CUT}`],
  ])('recusa %s com VALIDATION_ERROR', async (_case, url) => {
    // Arrange
    ctx = await createTestApp();

    // Act
    const response = await ctx.app.inject({ method: 'GET', url });

    // Assert
    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ error: { code: 'VALIDATION_ERROR' } });
  });
});

describe('POST /public/bookings', () => {
  it('confirma o agendamento, copia os serviços e guarda só o hash do token', async () => {
    // Arrange
    ctx = await createTestApp();

    // Act
    const response = await postBooking(
      bookingBody({
        serviceIds: [CUT, BEARD],
        customer: { name: 'Carlos Lima', phone: '11987654321', notes: 'Degradê' },
      }),
    );

    // Assert
    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.booking).toMatchObject({
      startsAt: '2026-12-15T12:00:00.000Z',
      endsAt: '2026-12-15T12:45:00.000Z',
      professional: { id: ANA, name: 'Ana' },
      services: [
        { id: CUT, name: 'Corte', durationMin: 30, priceCents: 4000 },
        { id: BEARD, name: 'Barba', durationMin: 15, priceCents: 2500 },
      ],
      totalPriceCents: 6500,
    });
    expect(body.manageToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(body.icsUrl).toBe(`/public/bookings/${body.manageToken}/ics`);
    const [stored] = await ctx.db.select().from(bookings);
    expect(stored).toMatchObject({ status: 'confirmed', source: 'public', notes: 'Degradê' });
    expect(stored?.manageTokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(stored)).not.toContain(body.manageToken);
    const [customer] = await ctx.db.select().from(customers);
    expect(customer).toMatchObject({ phone: '+5511987654321', name: 'Carlos Lima' });
    expect(await ctx.db.select().from(bookingServices)).toHaveLength(2);
  });

  it.each([
    ['INVALID_PHONE', 400, { customer: { name: 'Carlos', phone: '1134567890' } }],
    ['SERVICE_NOT_FOUND', 404, { serviceIds: [UNKNOWN] }],
    ['PROFESSIONAL_NOT_FOUND', 404, { professionalId: UNKNOWN }],
    ['SERVICE_NOT_OFFERED', 422, { serviceIds: [BEARD], professionalId: BRUNO }],
    ['SLOT_UNAVAILABLE', 409, { startsAt: '2026-12-15T12:07:00.000Z' }],
    ['SLOT_UNAVAILABLE', 409, { startsAt: '2026-12-15T16:00:00.000Z' }],
    ['SLOT_UNAVAILABLE', 409, { startsAt: '2026-12-08T12:00:00.000Z' }],
    ['VALIDATION_ERROR', 400, { customer: { name: 'C', phone: '11987654321' } }],
    ['VALIDATION_ERROR', 400, { startsAt: 'amanhã' }],
  ])('recusa com %s (%i)', async (code, status, overrides) => {
    // Arrange
    ctx = await createTestApp();

    // Act
    const response = await postBooking(bookingBody(overrides));

    // Assert
    expect(response.statusCode).toBe(status);
    expect(response.json()).toEqual({ error: { code } });
  });

  it('recusa JSON malformado com VALIDATION_ERROR', async () => {
    // Arrange
    ctx = await createTestApp();

    // Act
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/public/bookings',
      headers: { 'content-type': 'application/json' },
      payload: '{"serviceIds":',
    });

    // Assert
    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('recusa o terceiro agendamento futuro do mesmo telefone', async () => {
    // Arrange
    ctx = await createTestApp();
    await postBooking(bookingBody());
    await postBooking(bookingBody({ startsAt: '2026-12-15T12:30:00.000Z' }));

    // Act
    const response = await postBooking(bookingBody({ professionalId: BRUNO }));

    // Assert
    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ error: { code: 'BOOKING_LIMIT_REACHED' } });
  });
});

describe('concorrência', () => {
  it('dois pedidos simultâneos no mesmo horário: um confirma e o outro é recusado', async () => {
    // Arrange
    ctx = await createTestApp();
    const other = { name: 'Dora Reis', phone: '21987654321' };

    // Act
    const responses = await Promise.all([
      postBooking(bookingBody()),
      postBooking(bookingBody({ customer: other })),
    ]);

    // Assert
    expect(responses.map((response) => response.statusCode).sort()).toEqual([201, 409]);
    expect(await ctx.db.select().from(bookings)).toHaveLength(1);
  });

  it('o banco barra sobreposição mesmo que a validação seja contornada (SLOT_TAKEN)', async () => {
    // Arrange
    ctx = await createTestApp();
    const repository = new BookingRepository(ctx.db);
    const base = {
      professionalId: ANA,
      services: [{ id: CUT, name: 'Corte', durationMin: 30, priceCents: 4000 }],
      startsAt: at('2026-12-15T12:00Z'),
      endsAt: at('2026-12-15T12:30Z'),
      occupiedUntil: at('2026-12-15T12:30Z'),
      source: 'staff' as const,
      notes: null,
      createdAt: at('2026-12-14T12:00Z'),
      phoneLimit: null,
    };
    await repository.insert({
      ...base,
      customer: { phone: '+5511987654321', name: 'Carlos' },
      manageTokenHash: 'a',
    });

    // Act
    const overlapping = repository.insert({
      ...base,
      startsAt: at('2026-12-15T12:15Z'),
      endsAt: at('2026-12-15T12:45Z'),
      occupiedUntil: at('2026-12-15T12:45Z'),
      customer: { phone: '+5521987654321', name: 'Dora' },
      manageTokenHash: 'b',
    });

    // Assert
    await expect(overlapping).rejects.toEqual(new DomainError('SLOT_TAKEN'));
    expect(await ctx.db.select().from(customers)).toHaveLength(1);
  });

  it('com "qualquer", dois pedidos simultâneos são distribuídos entre profissionais diferentes', async () => {
    // Arrange
    ctx = await createTestApp();
    const other = { name: 'Dora Reis', phone: '21987654321' };

    // Act
    const responses = await Promise.all([
      postBooking(bookingBody({ professionalId: 'any' })),
      postBooking(bookingBody({ professionalId: 'any', customer: other })),
    ]);

    // Assert
    expect(responses.map((response) => response.statusCode)).toEqual([201, 201]);
    const chosen = responses.map((response) => response.json().booking.professional.id).sort();
    expect(chosen).toEqual([ANA, BRUNO].sort());
  });

  it('três pedidos simultâneos do mesmo telefone respeitam o limite de dois', async () => {
    // Arrange
    ctx = await createTestApp();

    // Act
    const responses = await Promise.all([
      postBooking(bookingBody()),
      postBooking(bookingBody({ professionalId: BRUNO })),
      postBooking(bookingBody({ startsAt: '2026-12-15T12:30:00.000Z' })),
    ]);

    // Assert
    expect(responses.map((response) => response.statusCode).sort()).toEqual([201, 201, 409]);
    expect(responses.find((response) => response.statusCode === 409)?.json()).toEqual({
      error: { code: 'BOOKING_LIMIT_REACHED' },
    });
  });
});

describe('cancelamento e arquivo de agenda', () => {
  it('agendamento cancelado libera o horário', async () => {
    // Arrange
    ctx = await createTestApp();
    await postBooking(bookingBody());
    await ctx.db.update(bookings).set({ status: 'cancelled' }).where(eq(bookings.professionalId, ANA));

    // Act
    const response = await getSlots(CUT, ANA);

    // Assert
    expect(response.json().slots[0]).toEqual({
      startsAt: '2026-12-15T12:00:00.000Z',
      professionalIds: [ANA],
    });
  });

  it('gera o .ics do agendamento pelo token', async () => {
    // Arrange
    ctx = await createTestApp();
    const created = (await postBooking(bookingBody({ serviceIds: [CUT, BEARD] }))).json();

    // Act
    const response = await ctx.app.inject({ method: 'GET', url: created.icsUrl });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('text/calendar');
    expect(response.body).toContain('DTSTART:20261215T120000Z');
    expect(response.body).toContain('DTEND:20261215T124500Z');
    expect(response.body).toContain('SUMMARY:Corte + Barba — Barbearia Teste');
    expect(response.body).toContain('DESCRIPTION:Profissional: Ana');
  });

  it('recusa .ics com token inválido', async () => {
    // Arrange
    ctx = await createTestApp();

    // Act
    const response = await ctx.app.inject({ method: 'GET', url: '/public/bookings/token-falso/ics' });

    // Assert
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: { code: 'NOT_FOUND' } });
  });
});

describe('privacidade e abuso', () => {
  it('não expõe dados do cliente na listagem nem nos logs', async () => {
    // Arrange
    ctx = await createTestApp();
    const created = (await postBooking(bookingBody())).json();
    await ctx.app.inject({ method: 'GET', url: created.icsUrl });

    // Act
    const slots = await getSlots(CUT, 'any');

    // Assert
    const logs = ctx.logs.join('\n');
    expect(logs).toContain('Agendamento criado');
    expect(logs).toContain('/public/bookings/:token/ics');
    for (const secret of ['Carlos', '98765', created.manageToken]) {
      expect(slots.body).not.toContain(secret);
      expect(logs).not.toContain(secret);
    }
  });

  it('limita a quantidade de agendamentos por IP', async () => {
    // Arrange
    ctx = await createTestApp({ rateLimitMax: 2 });
    await postBooking(bookingBody());
    await postBooking(bookingBody({ startsAt: '2026-12-15T12:30:00.000Z' }));

    // Act
    const response = await postBooking(bookingBody({ professionalId: BRUNO }));

    // Assert
    expect(response.statusCode).toBe(429);
    expect(response.json()).toEqual({ error: { code: 'RATE_LIMITED' } });
  });
});
