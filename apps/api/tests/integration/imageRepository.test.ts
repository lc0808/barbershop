import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { imageUrl } from '../../src/application/imageRefs.js';
import { ImageRepository } from '../../src/infra/db/ImageRepository.js';
import { businessSettings, galleryPhotos, professionals } from '../../src/infra/db/schema.js';
import { ANA } from '../support/scenario.js';
import { createTestApp, type TestApp } from '../support/testApp.js';

const HOUR_MS = 3_600_000;

let ctx: TestApp;

afterEach(async () => {
  await ctx.close();
});

/** Imagem de teste com bytes previsíveis. */
function image(id: string, createdAt = Date.UTC(2026, 11, 15, 12)) {
  return { id, bytes: new Uint8Array([1, 2, 3, id.length]), width: 800, height: 600, createdAt };
}

describe('ImageRepository', () => {
  it('grava, lê e ignora a mesma imagem enviada de novo', async () => {
    // Arrange
    ctx = await createTestApp();
    const repo = new ImageRepository(ctx.db);

    // Act
    await repo.save(image('a'.repeat(64)));
    await repo.save(image('a'.repeat(64)));
    const found = await repo.find('a'.repeat(64));

    // Assert
    expect(found).toEqual({ bytes: new Uint8Array([1, 2, 3, 64]), width: 800, height: 600, sizeBytes: 4 });
    expect(await repo.find('b'.repeat(64))).toBeNull();
  });

  it('apaga só as imagens que nenhum lugar usa', async () => {
    // Arrange
    ctx = await createTestApp();
    const repo = new ImageRepository(ctx.db);
    const [loose, onProfessional, onSite, onGallery] = ['1', '2', '3', '4'].map((char) =>
      char.repeat(64),
    ) as [string, string, string, string];
    for (const id of [loose, onProfessional, onSite, onGallery]) await repo.save(image(id));
    await ctx.db
      .update(professionals)
      .set({ photoUrl: imageUrl(onProfessional) })
      .where(eq(professionals.id, ANA));
    await ctx.db.update(businessSettings).set({ heroImageUrl: imageUrl(onSite) });
    await ctx.db
      .insert(galleryPhotos)
      .values({ imageUrl: imageUrl(onGallery), alt: 'Degradê', style: 'Degradê' });

    // Act
    const removed = await repo.deleteIfUnused([loose, onProfessional, onSite, onGallery]);

    // Assert
    expect(removed).toBe(1);
    expect(await repo.find(loose)).toBeNull();
    expect(await repo.find(onProfessional)).not.toBeNull();
    expect(await repo.find(onSite)).not.toBeNull();
    expect(await repo.find(onGallery)).not.toBeNull();
  });

  it('limpeza por idade apaga só as sem uso enviadas antes do corte', async () => {
    // Arrange
    ctx = await createTestApp();
    const repo = new ImageRepository(ctx.db);
    const now = Date.UTC(2026, 11, 15, 12);
    const [old, fresh, oldUsed] = ['5', '6', '7'].map((char) => char.repeat(64)) as [string, string, string];
    await repo.save(image(old, now - 25 * HOUR_MS));
    await repo.save(image(fresh, now - HOUR_MS));
    await repo.save(image(oldUsed, now - 25 * HOUR_MS));
    await ctx.db
      .update(professionals)
      .set({ photoUrl: imageUrl(oldUsed) })
      .where(eq(professionals.id, ANA));

    // Act
    const removed = await repo.deleteUnusedOlderThan(now - 24 * HOUR_MS);

    // Assert
    expect(removed).toBe(1);
    expect(await repo.find(old)).toBeNull();
    expect(await repo.find(fresh)).not.toBeNull();
    expect(await repo.find(oldUsed)).not.toBeNull();
  });
});
