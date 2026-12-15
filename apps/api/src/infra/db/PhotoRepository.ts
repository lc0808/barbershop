import { asc, count, eq, max } from 'drizzle-orm';
import type { GalleryRecord, PhotoAdminStore, SiteImages } from '../../application/ports.js';
import type { Database } from './client.js';
import { deleteUnusedImages } from './ImageRepository.js';
import { businessSettings, galleryPhotos, images, professionals } from './schema.js';

/** Uso das fotos no Postgres, com limpeza das imagens soltas na mesma transação. */
export class PhotoRepository implements PhotoAdminStore {
  /** Recebe a conexão Drizzle. */
  constructor(private readonly db: Database) {}

  /** Diz se a imagem foi enviada e ainda existe. */
  async imageExists(id: string): Promise<boolean> {
    const [row] = await this.db.select({ id: images.id }).from(images).where(eq(images.id, id));
    return row !== undefined;
  }

  /** Foto atual do profissional, ou `null` se ele não existe. */
  async professionalPhoto(id: string): Promise<{ photoUrl: string | null } | null> {
    const [row] = await this.db
      .select({ photoUrl: professionals.photoUrl })
      .from(professionals)
      .where(eq(professionals.id, id));
    return row ?? null;
  }

  /** Troca a foto do profissional e apaga as imagens liberadas que ficaram sem uso. */
  async setProfessionalPhoto(id: string, photoUrl: string | null, release: readonly string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.update(professionals).set({ photoUrl }).where(eq(professionals.id, id));
      await deleteUnusedImages(tx, release);
    });
  }

  /** Fotos do topo, dos serviços e do espaço. */
  async siteImages(): Promise<SiteImages> {
    const [row] = await this.db
      .select({
        hero: businessSettings.heroImageUrl,
        services: businessSettings.servicesImageUrl,
        place: businessSettings.placeImageUrl,
      })
      .from(businessSettings)
      .where(eq(businessSettings.id, 1));
    return row ?? { hero: null, services: null, place: null };
  }

  /** Grava as três fotos do site e apaga as liberadas sem uso. */
  async setSiteImages(site: SiteImages, release: readonly string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .update(businessSettings)
        .set({ heroImageUrl: site.hero, servicesImageUrl: site.services, placeImageUrl: site.place })
        .where(eq(businessSettings.id, 1));
      await deleteUnusedImages(tx, release);
    });
  }

  /** Fotos da galeria em ordem. */
  async listGallery(): Promise<GalleryRecord[]> {
    return this.db
      .select({
        id: galleryPhotos.id,
        imageUrl: galleryPhotos.imageUrl,
        alt: galleryPhotos.alt,
        style: galleryPhotos.style,
        professionalId: galleryPhotos.professionalId,
      })
      .from(galleryPhotos)
      .orderBy(asc(galleryPhotos.sortOrder), asc(galleryPhotos.id));
  }

  /**
   * Grava a foto no fim da galeria.
   *
   * @throws Error se o banco não devolver o id
   */
  async insertGallery(photo: Omit<GalleryRecord, 'id'>): Promise<string> {
    return this.db.transaction(async (tx) => {
      const [last] = await tx.select({ value: max(galleryPhotos.sortOrder) }).from(galleryPhotos);
      const [row] = await tx
        .insert(galleryPhotos)
        .values({ ...photo, sortOrder: (last?.value ?? 0) + 1 })
        .returning({ id: galleryPhotos.id });
      if (!row) throw new Error('Foto não gravada');
      return row.id;
    });
  }

  /** Altera descrição, estilo e profissional; `false` se a foto não existe. */
  async updateGallery(
    id: string,
    photo: Pick<GalleryRecord, 'alt' | 'style' | 'professionalId'>,
  ): Promise<boolean> {
    const rows = await this.db
      .update(galleryPhotos)
      .set(photo)
      .where(eq(galleryPhotos.id, id))
      .returning({ id: galleryPhotos.id });
    return rows.length > 0;
  }

  /** Exclui a foto e apaga as imagens liberadas sem uso; `false` se ela não existe. */
  async deleteGallery(id: string, release: readonly string[]): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const rows = await tx
        .delete(galleryPhotos)
        .where(eq(galleryPhotos.id, id))
        .returning({ id: galleryPhotos.id });
      await deleteUnusedImages(tx, release);
      return rows.length > 0;
    });
  }

  /** Grava a posição de cada foto conforme a lista. */
  async orderGallery(ids: readonly string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const [index, id] of ids.entries())
        await tx
          .update(galleryPhotos)
          .set({ sortOrder: index + 1 })
          .where(eq(galleryPhotos.id, id));
    });
  }

  /** Diz se o profissional está cadastrado. */
  async professionalExists(id: string): Promise<boolean> {
    const [row] = await this.db
      .select({ total: count() })
      .from(professionals)
      .where(eq(professionals.id, id));
    return (row?.total ?? 0) > 0;
  }
}
