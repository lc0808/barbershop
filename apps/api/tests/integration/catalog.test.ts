import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import {
  businessSettings,
  faqItems,
  galleryPhotos,
  professionals,
  services,
  workingHours,
} from '../../src/infra/db/schema.js';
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
      addressReference: 'Ao lado da padaria',
      parking: 'Vagas na rua',
      latitude: -23.55,
      longitude: -46.63,
      paymentMethods: ['cash', 'pix', 'bitcoin'],
      amenities: ['coffee', 'wifi'],
      lateToleranceMin: 10,
      googleRating: 4.9,
      googleReviewCount: 312,
      googleReviewsUrl: 'https://g.page/r/exemplo',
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
      location: {
        reference: 'Ao lado da padaria',
        parking: 'Vagas na rua',
        latitude: -23.55,
        longitude: -46.63,
      },
      paymentMethods: ['pix', 'cash'],
      amenities: ['wifi', 'coffee'],
      reviews: { rating: 4.9, count: 312, url: 'https://g.page/r/exemplo' },
      booking: {
        slotStepMin: 15,
        leadTimeMin: 60,
        horizonDays: 30,
        changeCutoffMin: 120,
        lateToleranceMin: 10,
      },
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
    expect(body.location).toEqual({ reference: null, parking: null, latitude: null, longitude: null });
    expect(body.paymentMethods).toEqual([]);
    expect(body.amenities).toEqual([]);
    expect(body.booking.lateToleranceMin).toBeNull();
  });

  it('descarta coordenada incompleta', async () => {
    // Arrange
    ctx = await createTestApp();
    await ctx.db.update(businessSettings).set({ latitude: -23.55 });

    // Act
    const body = (await get('/public/business')).json();

    // Assert
    expect(body.location).toMatchObject({ latitude: null, longitude: null });
  });

  it('descarta nota sem quantidade de avaliações', async () => {
    // Arrange
    ctx = await createTestApp();
    await ctx.db.update(businessSettings).set({ googleRating: 4.9, googleReviewsUrl: 'https://g.page/r/x' });

    // Act
    const body = (await get('/public/business')).json();

    // Assert
    expect(body.reviews).toEqual({ rating: null, count: null, url: 'https://g.page/r/x' });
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
          category: null,
          includes: [],
          popular: false,
          comboOf: [],
          professionalIds: [ANA],
        },
        {
          id: BEARD,
          name: 'Barba',
          description: null,
          durationMin: 15,
          priceCents: 2500,
          category: null,
          includes: [],
          popular: false,
          comboOf: [],
          professionalIds: [ANA],
        },
      ],
    });
  });

  it('devolve categoria, inclusos, destaque e esvazia o combo com parte inativa', async () => {
    // Arrange
    ctx = await createTestApp();
    const [combo] = await ctx.db
      .insert(services)
      .values({
        name: 'Corte + barba',
        durationMin: 45,
        priceCents: 5500,
        sortOrder: 9,
        category: 'Combos',
        includes: ['Lavagem', 'Toalha quente'],
        popular: true,
        comboOf: [CUT, BEARD],
      })
      .returning({ id: services.id });
    const complete = (await get('/public/services')).json();
    expect(complete.services.find((service: { id: string }) => service.id === combo?.id).comboOf).toEqual([
      CUT,
      BEARD,
    ]);
    await ctx.db.update(services).set({ active: false }).where(eq(services.id, BEARD));

    // Act
    const body = (await get('/public/services')).json();

    // Assert
    const view = body.services.find((service: { id: string }) => service.id === combo?.id);
    expect(view).toMatchObject({
      category: 'Combos',
      includes: ['Lavagem', 'Toalha quente'],
      popular: true,
      comboOf: [],
    });
    expect(body.services[0]).toMatchObject({ id: CUT, comboOf: [] });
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
    await ctx.db
      .update(professionals)
      .set({
        photoUrl: '/media/ana.jpg',
        specialty: 'Degradê e navalhado',
        careerStartYear: 2016,
        instagram: 'ana.corta',
      })
      .where(eq(professionals.id, ANA));

    // Act
    const response = await get('/public/professionals');

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      professionals: [
        {
          id: ANA,
          name: 'Ana',
          photoUrl: '/media/ana.jpg',
          specialty: 'Degradê e navalhado',
          careerStartYear: 2016,
          instagram: 'ana.corta',
          serviceIds: [CUT],
        },
        {
          id: BRUNO,
          name: 'Bruno',
          photoUrl: null,
          specialty: null,
          careerStartYear: null,
          instagram: null,
          serviceIds: [CUT],
        },
      ],
    });
  });
});

describe('GET /public/gallery', () => {
  it('lista as fotos em ordem, com cache curto', async () => {
    // Arrange
    ctx = await createTestApp();
    await ctx.db.insert(galleryPhotos).values([
      {
        imageUrl: '/media/2.jpg',
        alt: 'Barba desenhada',
        style: 'Barba',
        professionalId: BRUNO,
        sortOrder: 2,
      },
      {
        imageUrl: '/media/1.jpg',
        alt: 'Degradê navalhado',
        style: 'Degradê',
        professionalId: ANA,
        sortOrder: 1,
      },
      { imageUrl: '/media/3.jpg', alt: 'Corte social', style: 'Social', sortOrder: 3 },
    ]);

    // Act
    const response = await get('/public/gallery');

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('public, max-age=60');
    const id = expect.stringMatching(/^[0-9a-f-]{36}$/);
    expect(response.json()).toEqual({
      photos: [
        { id, imageUrl: '/media/1.jpg', alt: 'Degradê navalhado', style: 'Degradê', professionalId: ANA },
        { id, imageUrl: '/media/2.jpg', alt: 'Barba desenhada', style: 'Barba', professionalId: BRUNO },
        { id, imageUrl: '/media/3.jpg', alt: 'Corte social', style: 'Social', professionalId: null },
      ],
    });
  });

  it('mantém a foto de profissional inativo sem atribuir a ele', async () => {
    // Arrange
    ctx = await createTestApp();
    await ctx.db
      .insert(galleryPhotos)
      .values({ imageUrl: '/media/1.jpg', alt: 'Degradê', style: 'Degradê', professionalId: BRUNO });
    await ctx.db.update(professionals).set({ active: false }).where(eq(professionals.id, BRUNO));

    // Act
    const body = (await get('/public/gallery')).json();

    // Assert
    expect(body.photos).toHaveLength(1);
    expect(body.photos[0].professionalId).toBeNull();
  });

  it('devolve lista vazia sem fotos', async () => {
    // Arrange
    ctx = await createTestApp();

    // Act
    const body = (await get('/public/gallery')).json();

    // Assert
    expect(body).toEqual({ photos: [] });
  });
});

describe('GET /public/faq', () => {
  it('lista as perguntas em ordem, com cache curto', async () => {
    // Arrange
    ctx = await createTestApp();
    await ctx.db.insert(faqItems).values([
      { question: 'Atende criança?', answer: 'Sim.', sortOrder: 2 },
      { question: 'Preciso chegar antes?', answer: 'Cinco minutos.', sortOrder: 1 },
    ]);

    // Act
    const response = await get('/public/faq');

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('public, max-age=60');
    const id = expect.stringMatching(/^[0-9a-f-]{36}$/);
    expect(response.json()).toEqual({
      items: [
        { id, question: 'Preciso chegar antes?', answer: 'Cinco minutos.' },
        { id, question: 'Atende criança?', answer: 'Sim.' },
      ],
    });
  });

  it('devolve lista vazia sem perguntas', async () => {
    // Arrange
    ctx = await createTestApp();

    // Act
    const body = (await get('/public/faq')).json();

    // Assert
    expect(body).toEqual({ items: [] });
  });
});
