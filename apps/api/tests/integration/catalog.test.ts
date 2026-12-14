import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { businessSettings, professionals, services, workingHours } from '../../src/infra/db/schema.js';
import { ANA, BEARD, BRUNO, CUT } from '../support/scenario.js';
import { createTestApp, type TestApp } from '../support/testApp.js';

let ctx: TestApp;

afterEach(async () => {
  await ctx.close();
});

/** Faz um GET público. */
function get(url: string) {
  return ctx.app.inject({ method: 'GET', url });
}

describe('GET /public/business', () => {
  it('devolve os dados do estabelecimento com o horário de funcionamento unido', async () => {
    // Arrange
    ctx = await createTestApp();
    await ctx.db.update(businessSettings).set({
      addressLine: 'Rua A, 10',
      city: 'São Paulo',
      whatsapp: '+5511987654321',
      instagram: 'barbearia',
      heroImageUrl: '/media/hero.jpg',
      servicesImageUrl: '/media/tools.jpg',
      placeImageUrl: '/media/place.jpg',
    });
    await ctx.db.insert(workingHours).values([
      { professionalId: ANA, weekday: 2, startTime: '13:00', endTime: '19:00' },
      { professionalId: BRUNO, weekday: 6, startTime: '08:00', endTime: '12:00' },
    ]);

    // Act
    const response = await get('/public/business');

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('public, max-age=60');
    expect(response.json()).toEqual({
      name: 'Barbearia Teste',
      timeZone: 'America/Sao_Paulo',
      address: { line: 'Rua A, 10', city: 'São Paulo' },
      contacts: { whatsapp: '+5511987654321', instagram: 'barbearia' },
      images: { hero: '/media/hero.jpg', services: '/media/tools.jpg', place: '/media/place.jpg' },
      openingHours: [
        { weekday: 2, open: '09:00', close: '19:00' },
        { weekday: 6, open: '08:00', close: '12:00' },
      ],
      booking: { slotStepMin: 15, leadTimeMin: 60, horizonDays: 30, changeCutoffMin: 120 },
    });
  });

  it('ignora o expediente de profissional inativo e devolve contatos e imagens vazios como null', async () => {
    // Arrange
    ctx = await createTestApp();
    await ctx.db
      .insert(workingHours)
      .values({ professionalId: BRUNO, weekday: 1, startTime: '07:00', endTime: '22:00' });
    await ctx.db.update(professionals).set({ active: false }).where(eq(professionals.id, BRUNO));

    // Act
    const body = (await get('/public/business')).json();

    // Assert
    expect(body.openingHours).toEqual([{ weekday: 2, open: '09:00', close: '10:00' }]);
    expect(body.address).toEqual({ line: null, city: null });
    expect(body.contacts).toEqual({ whatsapp: null, instagram: null });
    expect(body.images).toEqual({ hero: null, services: null, place: null });
  });
});

describe('GET /public/services', () => {
  it('lista serviços ativos em ordem, com os profissionais ativos que os fazem', async () => {
    // Arrange
    ctx = await createTestApp();
    await ctx.db.update(professionals).set({ active: false }).where(eq(professionals.id, BRUNO));

    // Act
    const response = await get('/public/services');

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      services: [
        {
          id: CUT,
          name: 'Corte',
          description: null,
          durationMin: 30,
          priceCents: 4000,
          professionalIds: [ANA],
        },
        {
          id: BEARD,
          name: 'Barba',
          description: null,
          durationMin: 15,
          priceCents: 2500,
          professionalIds: [ANA],
        },
      ],
    });
  });

  it('não lista serviço inativo', async () => {
    // Arrange
    ctx = await createTestApp();
    await ctx.db.update(services).set({ active: false }).where(eq(services.id, BEARD));

    // Act
    const body = (await get('/public/services')).json();

    // Assert
    expect(body.services.map((service: { id: string }) => service.id)).toEqual([CUT]);
  });
});

describe('GET /public/professionals', () => {
  it('lista profissionais ativos em ordem, com a foto e só com serviços ativos', async () => {
    // Arrange
    ctx = await createTestApp();
    await ctx.db.update(services).set({ active: false }).where(eq(services.id, BEARD));
    await ctx.db.update(professionals).set({ photoUrl: '/media/ana.jpg' }).where(eq(professionals.id, ANA));

    // Act
    const response = await get('/public/professionals');

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      professionals: [
        { id: ANA, name: 'Ana', photoUrl: '/media/ana.jpg', serviceIds: [CUT] },
        { id: BRUNO, name: 'Bruno', photoUrl: null, serviceIds: [CUT] },
      ],
    });
  });
});
