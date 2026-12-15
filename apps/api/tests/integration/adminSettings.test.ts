import { afterEach, describe, expect, it } from 'vitest';
import { ADMIN_EMAIL, ADMIN_PASSWORD, addStaff, StaffClient } from '../support/staff.js';
import { ANA, CUT } from '../support/scenario.js';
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

/** Configurações completas e válidas. */
function settings(extra: Record<string, unknown> = {}) {
  return {
    name: 'Barbearia Nova',
    whatsapp: '(11) 98765-4321',
    instagram: 'barbearia.nova',
    addressLine: 'Rua das Flores, 100',
    city: 'São Paulo',
    addressReference: 'Ao lado da padaria',
    parking: 'Zona azul na rua',
    latitude: -23.55,
    longitude: -46.63,
    paymentMethods: ['pix', 'cash'],
    amenities: ['wifi', 'coffee'],
    lateToleranceMin: 10,
    googleRating: 4.8,
    googleReviewCount: 120,
    googleReviewsUrl: 'https://g.page/r/exemplo',
    slotStepMin: 30,
    leadTimeMin: 60,
    horizonDays: 30,
    bufferMin: 0,
    maxActiveBookingsPerPhone: 2,
    changeCutoffMin: 120,
    ...extra,
  };
}

/** Horários livres públicos da Ana na terça. */
async function publicSlots(): Promise<string[]> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/public/slots?date=2026-12-15&serviceIds=${CUT}&professionalId=${ANA}`,
  });
  return response.json().slots.map((slot: { startsAt: string }) => slot.startsAt);
}

describe('GET /admin/settings', () => {
  it('devolve dados e regras, com o fuso', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'GET', url: '/admin/settings' });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      name: 'Barbearia Teste',
      timeZone: 'America/Sao_Paulo',
      slotStepMin: 15,
      leadTimeMin: 60,
      whatsapp: null,
      paymentMethods: [],
    });
  });
});

describe('PUT /admin/settings', () => {
  it('salva, aparece no site e muda a grade de horários', async () => {
    // Arrange
    await setup();
    const before = await publicSlots();

    // Act
    const response = await admin.request({ method: 'PUT', url: '/admin/settings', payload: settings() });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      name: 'Barbearia Nova',
      whatsapp: '+5511987654321',
      timeZone: 'America/Sao_Paulo',
    });
    const business = (await ctx.app.inject({ method: 'GET', url: '/public/business' })).json();
    expect(business).toMatchObject({ name: 'Barbearia Nova', paymentMethods: ['pix', 'cash'] });
    expect(before).toHaveLength(3);
    expect(await publicSlots()).toHaveLength(2);
    expect(ctx.logs.join('')).toContain('Configurações alteradas');
  });

  it('campos opcionais vazios viram nulos', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: '/admin/settings',
      payload: settings({
        whatsapp: null,
        instagram: null,
        latitude: null,
        longitude: null,
        googleRating: null,
        googleReviewCount: null,
        googleReviewsUrl: null,
        lateToleranceMin: null,
      }),
    });

    // Assert
    expect(response.json()).toMatchObject({ whatsapp: null, latitude: null, googleRating: null });
  });

  it.each([
    ['grade fora da lista', { slotStepMin: 25 }],
    ['janela longa demais', { horizonDays: 181 }],
    ['antecedência acima de 24 h', { leadTimeMin: 1441 }],
    ['limite por telefone zero', { maxActiveBookingsPerPhone: 0 }],
    ['latitude sem longitude', { longitude: null }],
    ['nota sem contagem', { googleReviewCount: null }],
    ['nota acima de 5', { googleRating: 5.5 }],
    ['forma de pagamento desconhecida', { paymentMethods: ['cheque'] }],
    ['tentativa de trocar o fuso', { timeZone: 'Europe/Lisbon' }],
  ])('recusa %s com VALIDATION_ERROR', async (_label, extra) => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'PUT', url: '/admin/settings', payload: settings(extra) });

    // Assert
    expect(response.statusCode).toBe(400);
  });

  it('WhatsApp que não é celular brasileiro é INVALID_PHONE', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: '/admin/settings',
      payload: settings({ whatsapp: '(11) 3333-4444' }),
    });

    // Assert
    expect(response.json()).toEqual({ error: { code: 'INVALID_PHONE' } });
  });
});

describe('perguntas frequentes', () => {
  it('cria, edita, reordena e exclui, refletindo no site', async () => {
    // Arrange
    await setup();

    // Act
    const first = (
      await admin.request({
        method: 'POST',
        url: '/admin/faq',
        payload: { question: 'Aceita cartão?', answer: 'Sim, crédito e débito.' },
      })
    ).json().item;
    const second = (
      await admin.request({
        method: 'POST',
        url: '/admin/faq',
        payload: { question: 'Tem estacionamento?', answer: 'Zona azul na rua.' },
      })
    ).json().item;
    const edited = await admin.request({
      method: 'PUT',
      url: `/admin/faq/${first.id}`,
      payload: { question: 'Aceita cartão?', answer: 'Sim, crédito, débito e Pix.' },
    });
    const ordered = await admin.request({
      method: 'PUT',
      url: '/admin/faq/order',
      payload: { ids: [second.id, first.id] },
    });
    const listed = (await admin.request({ method: 'GET', url: '/admin/faq' })).json().items;
    const removed = await admin.request({ method: 'DELETE', url: `/admin/faq/${second.id}` });

    // Assert
    expect(edited.json().item.answer).toBe('Sim, crédito, débito e Pix.');
    expect(ordered.statusCode).toBe(204);
    expect(listed.map((item: { id: string }) => item.id)).toEqual([second.id, first.id]);
    expect(removed.statusCode).toBe(204);
    const site = (await ctx.app.inject({ method: 'GET', url: '/public/faq' })).json();
    expect(site.items.map((item: { question: string }) => item.question)).toEqual(['Aceita cartão?']);
  });

  it.each([
    ['pergunta curta', { question: 'Oi?', answer: 'Resposta válida.' }],
    ['resposta longa demais', { question: 'Pergunta válida?', answer: 'a'.repeat(801) }],
  ])('recusa %s com VALIDATION_ERROR', async (_label, payload) => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'POST', url: '/admin/faq', payload });

    // Assert
    expect(response.statusCode).toBe(400);
  });

  it('editar ou excluir id inexistente é NOT_FOUND', async () => {
    // Arrange
    await setup();

    // Act
    const edited = await admin.request({
      method: 'PUT',
      url: `/admin/faq/${MISSING}`,
      payload: { question: 'Pergunta?', answer: 'Resposta.' },
    });
    const removed = await admin.request({ method: 'DELETE', url: `/admin/faq/${MISSING}` });

    // Assert
    expect(edited.statusCode).toBe(404);
    expect(removed.statusCode).toBe(404);
  });
});

describe('permissões', () => {
  it.each([
    ['GET', '/admin/settings'],
    ['PUT', '/admin/settings'],
    ['GET', '/admin/faq'],
    ['POST', '/admin/faq'],
    ['PUT', `/admin/faq/${MISSING}`],
    ['DELETE', `/admin/faq/${MISSING}`],
    ['PUT', '/admin/faq/order'],
  ] as const)('%s %s: profissional 403, sem sessão 401', async (method, url) => {
    // Arrange
    await setup();

    // Act
    const asProfessional = await ana.request({ method, url, payload: {} });
    const anonymous = await new StaffClient(ctx.app).request({ method, url, payload: {} });

    // Assert
    expect(asProfessional.statusCode).toBe(403);
    expect(anonymous.statusCode).toBe(401);
  });
});
