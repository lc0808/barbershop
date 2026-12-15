import { DomainError } from './errors.js';
import { imageIdOf, imageUrl } from './imageRefs.js';
import type { Actor, AppLogger, GalleryRecord, PhotoAdminStore, SiteImages } from './ports.js';

const GALLERY_MAX_PHOTOS = 60;

/** Ids das imagens do painel que deixam de ser usadas ao trocar `before` por `after`. */
function released(before: readonly (string | null)[], after: readonly (string | null)[]): string[] {
  const kept = new Set(after);
  return before.filter((url) => url !== null && !kept.has(url)).flatMap((url) => imageIdOf(url) ?? []);
}

/** Uso das fotos enviadas: foto do profissional, fotos do site e galeria (só admin). */
export class AdminPhotoService {
  /** Recebe o armazenamento e o logger. */
  constructor(
    private readonly store: PhotoAdminStore,
    private readonly logger: AppLogger,
  ) {}

  /**
   * Só o admin mexe nas fotos (as rotas chamam antes de validar o corpo).
   *
   * @throws DomainError com FORBIDDEN
   */
  assertAdmin(actor: Actor): void {
    if (actor.role === 'admin') return;
    this.logger.warn({ userId: actor.userId, reason: 'FORBIDDEN' }, 'Ação no painel recusada');
    throw new DomainError('FORBIDDEN');
  }

  /**
   * Troca a foto do profissional (`null` volta para as iniciais) e apaga a anterior se ficou sem uso.
   *
   * @throws DomainError com FORBIDDEN, NOT_FOUND ou IMAGE_NOT_FOUND
   */
  async setProfessionalPhoto(
    actor: Actor,
    professionalId: string,
    imageId: string | null,
  ): Promise<string | null> {
    this.assertAdmin(actor);
    const current = await this.store.professionalPhoto(professionalId);
    if (!current) throw new DomainError('NOT_FOUND');
    await this.assertImage(imageId);
    const photoUrl = imageId ? imageUrl(imageId) : null;
    await this.store.setProfessionalPhoto(professionalId, photoUrl, released([current.photoUrl], [photoUrl]));
    this.logger.info({ professionalId, imageId }, 'Foto do profissional alterada');
    return photoUrl;
  }

  /**
   * Troca as fotos do site informadas (`null` mantém a atual) e apaga as anteriores sem uso.
   *
   * @throws DomainError com FORBIDDEN ou IMAGE_NOT_FOUND
   */
  async setSiteImages(
    actor: Actor,
    ids: { hero: string | null; services: string | null; place: string | null },
  ): Promise<SiteImages> {
    this.assertAdmin(actor);
    for (const id of [ids.hero, ids.services, ids.place]) await this.assertImage(id);
    const current = await this.store.siteImages();
    const next: SiteImages = {
      hero: ids.hero ? imageUrl(ids.hero) : current.hero,
      services: ids.services ? imageUrl(ids.services) : current.services,
      place: ids.place ? imageUrl(ids.place) : current.place,
    };
    const before = [current.hero, current.services, current.place];
    await this.store.setSiteImages(next, released(before, [next.hero, next.services, next.place]));
    this.logger.info({ userId: actor.userId }, 'Fotos do site alteradas');
    return next;
  }

  /**
   * Fotos da galeria em ordem.
   *
   * @throws DomainError com FORBIDDEN
   */
  async listGallery(actor: Actor): Promise<GalleryRecord[]> {
    this.assertAdmin(actor);
    return this.store.listGallery();
  }

  /**
   * Põe uma foto no fim da galeria (até 60).
   *
   * @throws DomainError com FORBIDDEN, GALLERY_FULL, IMAGE_NOT_FOUND ou PROFESSIONAL_NOT_FOUND
   */
  async addToGallery(
    actor: Actor,
    input: { imageId: string; alt: string; style: string; professionalId: string | null },
  ): Promise<GalleryRecord> {
    this.assertAdmin(actor);
    if ((await this.store.listGallery()).length >= GALLERY_MAX_PHOTOS) throw new DomainError('GALLERY_FULL');
    await this.assertImage(input.imageId);
    await this.assertProfessional(input.professionalId);
    const photo = {
      imageUrl: imageUrl(input.imageId),
      alt: input.alt,
      style: input.style,
      professionalId: input.professionalId,
    };
    const id = await this.store.insertGallery(photo);
    this.logger.info({ galleryId: id }, 'Galeria alterada');
    return { id, ...photo };
  }

  /**
   * Altera descrição, estilo e profissional de uma foto.
   *
   * @throws DomainError com FORBIDDEN, NOT_FOUND ou PROFESSIONAL_NOT_FOUND
   */
  async updateGallery(
    actor: Actor,
    id: string,
    input: { alt: string; style: string; professionalId: string | null },
  ): Promise<GalleryRecord> {
    this.assertAdmin(actor);
    await this.assertProfessional(input.professionalId);
    if (!(await this.store.updateGallery(id, input))) throw new DomainError('NOT_FOUND');
    this.logger.info({ galleryId: id }, 'Galeria alterada');
    const found = (await this.store.listGallery()).find((photo) => photo.id === id);
    if (!found) throw new DomainError('NOT_FOUND');
    return found;
  }

  /**
   * Tira a foto da galeria e apaga a imagem se ficou sem uso.
   *
   * @throws DomainError com FORBIDDEN ou NOT_FOUND
   */
  async removeFromGallery(actor: Actor, id: string): Promise<void> {
    this.assertAdmin(actor);
    const photo = (await this.store.listGallery()).find((item) => item.id === id);
    if (!photo) throw new DomainError('NOT_FOUND');
    await this.store.deleteGallery(id, released([photo.imageUrl], []));
    this.logger.info({ galleryId: id }, 'Galeria alterada');
  }

  /**
   * Grava a nova ordem; a lista precisa ter exatamente as fotos existentes.
   *
   * @throws DomainError com FORBIDDEN ou VALIDATION_ERROR
   */
  async orderGallery(actor: Actor, ids: readonly string[]): Promise<void> {
    this.assertAdmin(actor);
    const current = (await this.store.listGallery()).map((photo) => photo.id);
    const same =
      ids.length === current.length &&
      new Set(ids).size === ids.length &&
      ids.every((id) => current.includes(id));
    if (!same) throw new DomainError('VALIDATION_ERROR');
    await this.store.orderGallery(ids);
    this.logger.info({ count: ids.length }, 'Galeria alterada');
  }

  /**
   * Confere que a imagem informada existe.
   *
   * @throws DomainError com IMAGE_NOT_FOUND
   */
  private async assertImage(id: string | null): Promise<void> {
    if (id !== null && !(await this.store.imageExists(id))) throw new DomainError('IMAGE_NOT_FOUND');
  }

  /**
   * Confere que o profissional informado existe.
   *
   * @throws DomainError com PROFESSIONAL_NOT_FOUND
   */
  private async assertProfessional(id: string | null): Promise<void> {
    if (id !== null && !(await this.store.professionalExists(id)))
      throw new DomainError('PROFESSIONAL_NOT_FOUND');
  }
}
