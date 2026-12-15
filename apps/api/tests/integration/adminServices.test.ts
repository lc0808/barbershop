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

/** Corpo válido de um serviço novo. */
function body(extra: Record<string, unknown> = {}) {
  return {
    name: 'Pigmentação',
    description: 'Disfarça falhas na barba.',
    durationMin: 25,
    priceCents: 3000,
    category: 'Barba',
    includes: ['Teste de cor'],
    popular: false,
    comboOf: [],
    professionalIds: [ANA],
    ...extra,
  };
}

/** Serviços do site público. */
async function publicServices(): Promise<{ id: string; name: string; professionalIds: string[] }[]> {
  return (await ctx.app.inject({ method: 'GET', url: '/public/services' })).json().services;
}

describe('GET /admin/services', () => {
  it('lista ativos e inativos com quem faz cada um', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'GET', url: '/admin/services' });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json().services).toEqual([
      expect.objectContaining({ id: CUT, name: 'Corte', active: true, professionalIds: [ANA, BRUNO] }),
      expect.objectContaining({ id: BEARD, name: 'Barba', active: true, professionalIds: [ANA] }),
    ]);
  });
});

describe('POST /admin/services', () => {
  it('cria no fim da ordem e aparece no site com quem faz', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'POST', url: '/admin/services', payload: body() });

    // Assert
    expect(response.statusCode).toBe(201);
    expect(response.json().service).toMatchObject({
      name: 'Pigmentação',
      durationMin: 25,
      active: true,
      professionalIds: [ANA],
    });
    const listed = await publicServices();
    expect(listed.at(-1)).toMatchObject({ name: 'Pigmentação', professionalIds: [ANA] });
    expect(ctx.logs.join('')).toContain('Serviço criado');
  });

  it('cria combo com duas partes ativas', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'POST',
      url: '/admin/services',
      payload: body({ name: 'Corte + barba', comboOf: [CUT, BEARD], durationMin: 45 }),
    });

    // Assert
    expect(response.statusCode).toBe(201);
    expect(response.json().service.comboOf).toEqual([CUT, BEARD]);
  });

  it.each([
    ['duração fora da grade de 5', { durationMin: 22 }],
    ['duração longa demais', { durationMin: 485 }],
    ['preço negativo', { priceCents: -1 }],
    ['nome curto', { name: 'A' }],
    ['includes demais', { includes: Array.from({ length: 9 }, (_, i) => `item ${i}`) }],
  ])('recusa %s com VALIDATION_ERROR', async (_label, extra) => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'POST', url: '/admin/services', payload: body(extra) });

    // Assert
    expect(response.statusCode).toBe(400);
  });

  it('combo com uma parte só é INVALID_COMBO', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'POST',
      url: '/admin/services',
      payload: body({ comboOf: [CUT] }),
    });

    // Assert
    expect(response.statusCode).toBe(422);
    expect(response.json()).toEqual({ error: { code: 'INVALID_COMBO' } });
  });

  it('profissional inexistente é PROFESSIONAL_NOT_FOUND', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'POST',
      url: '/admin/services',
      payload: body({ professionalIds: [MISSING] }),
    });

    // Assert
    expect(response.json()).toEqual({ error: { code: 'PROFESSIONAL_NOT_FOUND' } });
  });
});

describe('PUT /admin/services/:id', () => {
  it('muda preço e quem faz; desativar tira do site', async () => {
    // Arrange
    await setup();

    // Act
    const changed = await admin.request({
      method: 'PUT',
      url: `/admin/services/${BEARD}`,
      payload: body({
        name: 'Barba',
        durationMin: 15,
        priceCents: 3000,
        professionalIds: [ANA, BRUNO],
        active: true,
      }),
    });
    const off = await admin.request({
      method: 'PUT',
      url: `/admin/services/${BEARD}`,
      payload: body({
        name: 'Barba',
        durationMin: 15,
        priceCents: 3000,
        professionalIds: [ANA, BRUNO],
        active: false,
      }),
    });

    // Assert
    expect(changed.json().service).toMatchObject({ priceCents: 3000, professionalIds: [ANA, BRUNO] });
    expect(off.json().service.active).toBe(false);
    expect((await publicServices()).map((service) => service.id)).toEqual([CUT]);
  });

  it('não desativa parte de combo ativo', async () => {
    // Arrange
    await setup();
    await admin.request({
      method: 'POST',
      url: '/admin/services',
      payload: body({ name: 'Combo', comboOf: [CUT, BEARD] }),
    });

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: `/admin/services/${BEARD}`,
      payload: body({ name: 'Barba', durationMin: 15, priceCents: 2500, active: false }),
    });

    // Assert
    expect(response.json()).toEqual({ error: { code: 'INVALID_COMBO' } });
  });

  it('id inexistente é NOT_FOUND', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: `/admin/services/${MISSING}`,
      payload: body({ active: true }),
    });

    // Assert
    expect(response.statusCode).toBe(404);
  });
});

describe('PUT /admin/services/order', () => {
  it('reordena e o site segue a ordem', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: '/admin/services/order',
      payload: { ids: [BEARD, CUT] },
    });

    // Assert
    expect(response.statusCode).toBe(204);
    expect((await publicServices()).map((service) => service.id)).toEqual([BEARD, CUT]);
  });

  it('lista que não bate com os serviços existentes é VALIDATION_ERROR', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: '/admin/services/order',
      payload: { ids: [CUT] },
    });

    // Assert
    expect(response.statusCode).toBe(400);
  });
});

describe('permissões', () => {
  it.each([
    ['GET', '/admin/services'],
    ['POST', '/admin/services'],
    ['PUT', `/admin/services/${CUT}`],
    ['PUT', '/admin/services/order'],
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
