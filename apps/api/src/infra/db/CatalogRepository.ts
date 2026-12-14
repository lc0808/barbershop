import type { WeeklyShift } from '@barbershop/core';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { BusinessProfile, CatalogLink, CatalogReader } from '../../application/CatalogService.js';
import type { Database } from './client.js';
import {
  businessSettings,
  faqItems,
  galleryPhotos,
  professionalServices,
  professionals,
  services,
  workingHours,
} from './schema.js';

/** Leitura do catálogo público no Postgres. */
export class CatalogRepository implements CatalogReader {
  /** Recebe a conexão Drizzle. */
  constructor(private readonly db: Database) {}

  /**
   * Perfil do estabelecimento (linha única).
   *
   * @throws Error se o estabelecimento ainda não foi configurado
   */
  async getBusinessProfile(): Promise<BusinessProfile> {
    const [row] = await this.db.select().from(businessSettings).where(eq(businessSettings.id, 1));
    if (!row) throw new Error('Estabelecimento não configurado');
    return row;
  }

  /** Serviços ativos na ordem de exibição. */
  async listActiveServices() {
    return this.db
      .select({
        id: services.id,
        name: services.name,
        description: services.description,
        durationMin: services.durationMin,
        priceCents: services.priceCents,
        category: services.category,
        includes: services.includes,
        popular: services.popular,
        comboOf: services.comboOf,
      })
      .from(services)
      .where(eq(services.active, true))
      .orderBy(asc(services.sortOrder), asc(services.name));
  }

  /** Profissionais ativos na ordem de cadastro. */
  async listActiveProfessionals() {
    return this.db
      .select({
        id: professionals.id,
        name: professionals.name,
        photoUrl: professionals.photoUrl,
        specialty: professionals.specialty,
        careerStartYear: professionals.careerStartYear,
        instagram: professionals.instagram,
      })
      .from(professionals)
      .where(eq(professionals.active, true))
      .orderBy(asc(professionals.sortOrder), asc(professionals.name));
  }

  /** Fotos da galeria em ordem; o profissional só aparece se estiver ativo. */
  async listGalleryPhotos() {
    return this.db
      .select({
        id: galleryPhotos.id,
        imageUrl: galleryPhotos.imageUrl,
        alt: galleryPhotos.alt,
        style: galleryPhotos.style,
        professionalId: sql<
          string | null
        >`case when ${professionals.active} then ${galleryPhotos.professionalId} end`,
      })
      .from(galleryPhotos)
      .leftJoin(professionals, eq(professionals.id, galleryPhotos.professionalId))
      .orderBy(asc(galleryPhotos.sortOrder), asc(galleryPhotos.id));
  }

  /** Perguntas frequentes em ordem. */
  async listFaqItems() {
    return this.db
      .select({ id: faqItems.id, question: faqItems.question, answer: faqItems.answer })
      .from(faqItems)
      .orderBy(asc(faqItems.sortOrder), asc(faqItems.id));
  }

  /** Quem faz o quê, só entre profissionais e serviços ativos, na ordem de cadastro de ambos. */
  async listActiveLinks(): Promise<CatalogLink[]> {
    return this.db
      .select({
        professionalId: professionalServices.professionalId,
        serviceId: professionalServices.serviceId,
      })
      .from(professionalServices)
      .innerJoin(professionals, eq(professionals.id, professionalServices.professionalId))
      .innerJoin(services, eq(services.id, professionalServices.serviceId))
      .where(and(eq(professionals.active, true), eq(services.active, true)))
      .orderBy(asc(professionals.sortOrder), asc(services.sortOrder));
  }

  /** Expedientes semanais dos profissionais ativos. */
  async listActiveShifts(): Promise<WeeklyShift[]> {
    return this.db
      .select({ weekday: workingHours.weekday, start: workingHours.startTime, end: workingHours.endTime })
      .from(workingHours)
      .innerJoin(professionals, eq(professionals.id, workingHours.professionalId))
      .where(eq(professionals.active, true));
  }
}
