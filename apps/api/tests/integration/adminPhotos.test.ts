import { afterEach, describe, expect, it } from 'vitest';
import { imageUrl } from '../../src/application/imageRefs.js';
import { ImageRepository } from '../../src/infra/db/ImageRepository.js';
import { galleryPhotos } from '../../src/infra/db/schema.js';
import { ADMIN_EMAIL, ADMIN_PASSWORD, addStaff, StaffClient } from '../support/staff.js';
import { ANA, BRUNO } from '../support/scenario.js';
import { createTestApp, type TestApp } from '../support/testApp.js';

const MISSING = '00000000-0000-4000-8000-000000000000';
const [FIRST, SECOND, THIRD] = ['1', '2', '3'].map((char) => char.repeat(64)) as [string, string, string];

let ctx: TestApp;
let admin: StaffClient;
let ana: StaffClient;
let images: ImageRepository;

afterEach(async () => {
  await ctx.close();
});

/** Sobe a API com admin e Ana logados e três imagens já enviadas. */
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
  images = new ImageRepository(ctx.db);
  for (const id of [FIRST, SECOND, THIRD])
    await images.save({
      id,
      bytes: new Uint8Array([1]),
      width: 800,
      height: 800,
      createdAt: ctx.clock.now(),
    });
}

/** Foto pública de um profissional. */
async function publicPhoto(id: string): Promise<string | null | undefined> {
  const body = (await ctx.app.inject({ method: 'GET', url: '/public/professionals' })).json() as {
    professionals: { id: string; photoUrl: string | null }[];
  };
  return body.professionals.find((person) => person.id === id)?.photoUrl;
}

/** Galeria pública. */
async function publicGallery(): Promise<{ imageUrl: string; alt: string }[]> {
  return (await ctx.app.inject({ method: 'GET', url: '/public/gallery' })).json().photos;
}

describe('PUT /admin/professionals/:id/photo', () => {
  it('troca a foto, aparece no site e apaga a anterior que ficou sem uso', async () => {
    // Arrange
    await setup();
    await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${ANA}/photo`,
      payload: { imageId: FIRST },
    });

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${ANA}/photo`,
      payload: { imageId: SECOND },
    });

    // Assert
    expect(response.statusCode).toBe(200);
    expect(response.json().professional.photoUrl).toBe(imageUrl(SECOND));
    expect(await publicPhoto(ANA)).toBe(imageUrl(SECOND));
    expect(await images.find(FIRST)).toBeNull();
    expect(ctx.logs.join('')).toContain('Foto do profissional alterada');
  });

  it('null volta para as iniciais', async () => {
    // Arrange
    await setup();
    await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${ANA}/photo`,
      payload: { imageId: FIRST },
    });

    // Act
    await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${ANA}/photo`,
      payload: { imageId: null },
    });

    // Assert
    expect(await publicPhoto(ANA)).toBeNull();
    expect(await images.find(FIRST)).toBeNull();
  });

  it('foto usada em outro lugar não é apagada', async () => {
    // Arrange
    await setup();
    await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${ANA}/photo`,
      payload: { imageId: FIRST },
    });
    await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${BRUNO}/photo`,
      payload: { imageId: FIRST },
    });

    // Act
    await admin.request({
      method: 'PUT',
      url: `/admin/professionals/${ANA}/photo`,
      payload: { imageId: SECOND },
    });

    // Assert
    expect(await images.find(FIRST)).not.toBeNull();
  });

  it.each([
    ['imagem inexistente', ANA, { imageId: 'f'.repeat(64) }, 404, 'IMAGE_NOT_FOUND'],
    ['profissional inexistente', MISSING, { imageId: FIRST }, 404, 'NOT_FOUND'],
    ['id de imagem malformado', ANA, { imageId: 'abc' }, 400, 'VALIDATION_ERROR'],
  ])('%s', async (_label, id, payload, status, code) => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'PUT', url: `/admin/professionals/${id}/photo`, payload });

    // Assert
    expect(response.statusCode).toBe(status);
    expect(response.json()).toEqual({ error: { code } });
  });
});

describe('PUT /admin/settings/images', () => {
  it('troca só as fotos informadas e mantém as outras', async () => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({
      method: 'PUT',
      url: '/admin/settings/images',
      payload: { hero: FIRST, services: null, place: SECOND },
    });

    // Assert
    expect(response.json()).toEqual({
      images: { hero: imageUrl(FIRST), services: null, place: imageUrl(SECOND) },
    });
    const business = (await ctx.app.inject({ method: 'GET', url: '/public/business' })).json();
    expect(business.images).toEqual({ hero: imageUrl(FIRST), services: null, place: imageUrl(SECOND) });
    expect(ctx.logs.join('')).toContain('Fotos do site alteradas');
  });

  it('trocar a foto do topo apaga a anterior sem uso', async () => {
    // Arrange
    await setup();
    await admin.request({
      method: 'PUT',
      url: '/admin/settings/images',
      payload: { hero: FIRST, services: null, place: null },
    });

    // Act
    await admin.request({
      method: 'PUT',
      url: '/admin/settings/images',
      payload: { hero: THIRD, services: null, place: null },
    });

    // Assert
    expect(await images.find(FIRST)).toBeNull();
  });
});

describe('galeria', () => {
  it('cria, edita, ordena e exclui, refletindo no site e apagando a imagem sem uso', async () => {
    // Arrange
    await setup();

    // Act
    const first = (
      await admin.request({
        method: 'POST',
        url: '/admin/gallery',
        payload: { imageId: FIRST, alt: 'Degradê navalhado', style: 'Degradê', professionalId: ANA },
      })
    ).json().photo;
    const second = (
      await admin.request({
        method: 'POST',
        url: '/admin/gallery',
        payload: { imageId: SECOND, alt: 'Barba desenhada', style: 'Barba' },
      })
    ).json().photo;
    const edited = await admin.request({
      method: 'PUT',
      url: `/admin/gallery/${first.id}`,
      payload: { alt: 'Degradê com risca', style: 'Degradê' },
    });
    const ordered = await admin.request({
      method: 'PUT',
      url: '/admin/gallery/order',
      payload: { ids: [second.id, first.id] },
    });
    const listed = (await admin.request({ method: 'GET', url: '/admin/gallery' })).json().photos;
    const removed = await admin.request({ method: 'DELETE', url: `/admin/gallery/${second.id}` });

    // Assert
    expect(first).toMatchObject({ imageUrl: imageUrl(FIRST), professionalId: ANA });
    expect(edited.json().photo).toMatchObject({ alt: 'Degradê com risca', professionalId: null });
    expect(ordered.statusCode).toBe(204);
    expect(listed.map((photo: { id: string }) => photo.id)).toEqual([second.id, first.id]);
    expect(removed.statusCode).toBe(204);
    expect(await publicGallery()).toEqual([
      expect.objectContaining({ imageUrl: imageUrl(FIRST), alt: 'Degradê com risca' }),
    ]);
    expect(await images.find(SECOND)).toBeNull();
  });

  it('galeria com 60 fotos recusa a próxima (GALLERY_FULL)', async () => {
    // Arrange
    await setup();
    await ctx.db
      .insert(galleryPhotos)
      .values(
        Array.from({ length: 60 }, (_, index) => ({
          imageUrl: `/demo/${index}.jpg`,
          alt: 'Foto',
          style: 'Corte',
          sortOrder: index,
        })),
      );

    // Act
    const response = await admin.request({
      method: 'POST',
      url: '/admin/gallery',
      payload: { imageId: FIRST, alt: 'Mais uma', style: 'Corte' },
    });

    // Assert
    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ error: { code: 'GALLERY_FULL' } });
  });

  it.each([
    ['descrição curta', { imageId: FIRST, alt: 'ab', style: 'Corte' }, 400, 'VALIDATION_ERROR'],
    [
      'imagem inexistente',
      { imageId: 'f'.repeat(64), alt: 'Degradê', style: 'Corte' },
      404,
      'IMAGE_NOT_FOUND',
    ],
    [
      'profissional inexistente',
      { imageId: FIRST, alt: 'Degradê', style: 'Corte', professionalId: MISSING },
      404,
      'PROFESSIONAL_NOT_FOUND',
    ],
  ])('recusa %s', async (_label, payload, status, code) => {
    // Arrange
    await setup();

    // Act
    const response = await admin.request({ method: 'POST', url: '/admin/gallery', payload });

    // Assert
    expect(response.statusCode).toBe(status);
    expect(response.json()).toEqual({ error: { code } });
  });

  it('editar ou excluir foto inexistente é NOT_FOUND', async () => {
    // Arrange
    await setup();

    // Act
    const edited = await admin.request({
      method: 'PUT',
      url: `/admin/gallery/${MISSING}`,
      payload: { alt: 'Degradê', style: 'Corte' },
    });
    const removed = await admin.request({ method: 'DELETE', url: `/admin/gallery/${MISSING}` });

    // Assert
    expect(edited.statusCode).toBe(404);
    expect(removed.statusCode).toBe(404);
  });
});

describe('permissões', () => {
  it.each([
    ['PUT', `/admin/professionals/${ANA}/photo`],
    ['PUT', '/admin/settings/images'],
    ['GET', '/admin/gallery'],
    ['POST', '/admin/gallery'],
    ['PUT', `/admin/gallery/${MISSING}`],
    ['DELETE', `/admin/gallery/${MISSING}`],
    ['PUT', '/admin/gallery/order'],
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
