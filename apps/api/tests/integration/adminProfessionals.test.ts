import { afterEach, describe, expect, it } from 'vitest';
import { ADMIN_EMAIL, ADMIN_PASSWORD, addStaff, StaffClient } from '../support/staff.js';
import { ANA, BEARD, BRUNO, CUT } from '../support/scenario.js';
import { createTestApp, type TestApp } from '../support/testApp.js';

const MISSING = '00000000-0000-4000-8000-000000000000';

let ctx: TestApp;
let admin: StaffClient;
let ana: StaffClient;

afterEach(async () => {
  await ctx.close();
});

/** Sobe a API com o admin e a profissional Ana (com acesso) logados. */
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

/** Corpo válido de um profissional. */
function body(extra: Record<string, unknown> = {}) {
  return {
    name: 'Caio',
    specialty: 'Degradê',
    careerStartYear: 2019,
    instagram: 'caio.barber',
    serviceIds: [CUT],
    ...extra,
  };
}

/** Profissionais do site público. */
async function publicProfessionals(): Promise<{ id: string; name: string }[]> {
  return (await ctx.app.inject({ method: 'GET', url: '/public/professionals' })).json().professionals;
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

describe('GET /admin/professionals', () => {
  it('lista com serviços, se tem horários e o acesso ao painel', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'GET', url: '/admin/professionals' });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json().professionals).toEqual([
      expect.objectContaining({
        id: ANA,
        name: 'Ana',
        active: true,
        serviceIds: [CUT, BEARD],
        hasHours: true,
        access: { userId: expect.any(String), email: 'ana@barbearia.com', active: true },
      }),
      expect.objectContaining({ id: BRUNO, serviceIds: [CUT], access: null }),
    ]);
  });
});

describe('POST /admin/professionals', () => {
  it('cria sem horários, no fim da ordem, e aparece no site', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'POST', url: '/admin/professionals', payload: body() });

    // Assert
    expect(response.statusCode).toBe(201);
    expect(response.json().professional).toMatchObject({
      name: 'Caio',
      specialty: 'Degradê',
      careerStartYear: 2019,
      instagram: 'caio.barber',
      serviceIds: [CUT],
      hasHours: false,
      access: null,
    });
    expect((await publicProfessionals()).at(-1)?.name).toBe('Caio');
  });

  it.each([
    ['nome curto', { name: 'C' }],
    ['ano no futuro', { careerStartYear: 2030 }],
    ['Instagram com @', { instagram: '@caio' }],
  ])('recusa %s com VALIDATION_ERROR', async (_label, extra) => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'POST',
      url: '/admin/professionals',
      payload: body(extra),
    });

    // Assert
    expect(response.statusCode).toBe(400);
  });

  it('serviço inexistente é SERVICE_NOT_FOUND', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'POST',
      url: '/admin/professionals',
      payload: body({ serviceIds: [MISSING] }),
    });

    // Assert
    expect(response.json()).toEqual({ error: { code: 'SERVICE_NOT_FOUND' } });
  });
});

describe('PUT /admin/professionals/:id', () => {
  it('edita dados e serviços', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${BRUNO}`,
      payload: body({ name: 'Bruno', serviceIds: [CUT, BEARD], active: true }),
    });

    // Assert
    expect(response.json()).toMatchObject({
      professional: { name: 'Bruno', serviceIds: [CUT, BEARD] },
      conflicts: [],
    });
  });

  it('desativar lista os agendamentos futuros, tira do site e derruba o acesso dele', async () => {
    // Arrange
    await setup();
    const booked = await book(ANA, '2026-12-15T12:00:00.000Z');

    // Act
    const preview = await admin.request({
      method: 'POST',
      url: `/admin/professionals/${ANA}/deactivate/preview`,
    });
    const response = await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${ANA}`,
      payload: body({ name: 'Ana', serviceIds: [CUT, BEARD], active: false }),
    });

    // Assert
    expect(preview.json().conflicts.map((item: { id: string }) => item.id)).toEqual([
      booked.json().booking.id,
    ]);
    expect(response.json().professional).toMatchObject({ active: false, access: { active: false } });
    expect(response.json().conflicts).toHaveLength(1);
    expect((await publicProfessionals()).map((person) => person.id)).toEqual([BRUNO]);
    expect((await ana.request({ method: 'GET', url: '/admin/auth/me' })).statusCode).toBe(401);
    expect((await ana.login('ana@barbearia.com', 'senha-da-ana')).statusCode).toBe(401);
  });

  it('reativar não reativa o acesso', async () => {
    // Arrange
    await setup();
    await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${ANA}`,
      payload: body({ name: 'Ana', active: false }),
    });

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${ANA}`,
      payload: body({ name: 'Ana', active: true }),
    });

    // Assert
    expect(response.json().professional).toMatchObject({ active: true, access: { active: false } });
  });

  it('id inexistente é NOT_FOUND', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${MISSING}`,
      payload: body({ active: true }),
    });

    // Assert
    expect(response.statusCode).toBe(404);
  });
});

describe('PUT /admin/professionals/order', () => {
  it('reordena e o site segue a ordem', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: '/admin/professionals/order',
      payload: { ids: [BRUNO, ANA] },
    });

    // Assert
    expect(response.statusCode).toBe(204);
    expect((await publicProfessionals()).map((person) => person.id)).toEqual([BRUNO, ANA]);
  });
});

describe('permissões', () => {
  it.each([
    ['GET', '/admin/professionals'],
    ['POST', '/admin/professionals'],
    ['PUT', `/admin/professionals/${ANA}`],
    ['POST', `/admin/professionals/${ANA}/deactivate/preview`],
    ['PUT', '/admin/professionals/order'],
  ] as const)('%s %s: profissional 403, sem sessão 401', async (method, url) => {
    // Arrange
    await setup();

    // Act
    const asProfessional = await ana.request({ method, url, payload: body({ active: true }) });
    const anonymous = await new StaffClient(ctx.app).request({
      method,
      url,
      payload: body({ active: true }),
    });

    // Assert
    expect(asProfessional.statusCode).toBe(403);
    expect(anonymous.statusCode).toBe(401);
  });
});
