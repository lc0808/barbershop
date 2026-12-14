import type {
  BusinessResponse,
  FaqItemView,
  FaqResponse,
  GalleryPhotoView,
  GalleryResponse,
  ProfessionalsResponse,
  ServicesResponse,
} from '@barbershop/contracts';
import { AMENITIES, PAYMENT_METHODS } from '@barbershop/contracts';
import { mergeOpeningHours, type WeeklyShift } from '@barbershop/core';

export interface BusinessProfile {
  name: string;
  timeZone: string;
  slotStepMin: number;
  leadTimeMin: number;
  horizonDays: number;
  changeCutoffMin: number;
  addressLine: string | null;
  city: string | null;
  whatsapp: string | null;
  instagram: string | null;
  heroImageUrl: string | null;
  servicesImageUrl: string | null;
  placeImageUrl: string | null;
  addressReference: string | null;
  parking: string | null;
  latitude: number | null;
  longitude: number | null;
  paymentMethods: string[];
  amenities: string[];
  lateToleranceMin: number | null;
  googleRating: number | null;
  googleReviewCount: number | null;
  googleReviewsUrl: string | null;
}

/** Valores conhecidos de `allowed` presentes em `values`, na ordem de `allowed`. */
function known<T extends string>(allowed: readonly T[], values: string[]): T[] {
  return allowed.filter((item) => values.includes(item));
}

export interface CatalogProfessional {
  id: string;
  name: string;
  photoUrl: string | null;
  specialty: string | null;
  careerStartYear: number | null;
  instagram: string | null;
}

export interface CatalogServiceRow {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceCents: number;
  category: string | null;
  includes: string[];
  popular: boolean;
  comboOf: string[];
}

export interface CatalogLink {
  professionalId: string;
  serviceId: string;
}

export interface CatalogReader {
  getBusinessProfile(): Promise<BusinessProfile>;
  listActiveServices(): Promise<CatalogServiceRow[]>;
  listActiveProfessionals(): Promise<CatalogProfessional[]>;
  listGalleryPhotos(): Promise<GalleryPhotoView[]>;
  listFaqItems(): Promise<FaqItemView[]>;
  listActiveLinks(): Promise<CatalogLink[]>;
  listActiveShifts(): Promise<WeeklyShift[]>;
}

/** Leitura pública do catálogo: estabelecimento, serviços e profissionais, só com itens ativos. */
export class CatalogService {
  /** Recebe a leitura do catálogo. */
  constructor(private readonly reader: CatalogReader) {}

  /** Dados públicos do estabelecimento, com o horário de funcionamento resumido a partir dos expedientes da equipe. */
  async business(): Promise<BusinessResponse> {
    const [profile, shifts] = await Promise.all([
      this.reader.getBusinessProfile(),
      this.reader.listActiveShifts(),
    ]);
    return {
      name: profile.name,
      timeZone: profile.timeZone,
      address: { line: profile.addressLine, city: profile.city },
      contacts: { whatsapp: profile.whatsapp, instagram: profile.instagram },
      images: {
        hero: profile.heroImageUrl,
        services: profile.servicesImageUrl,
        place: profile.placeImageUrl,
      },
      location: {
        reference: profile.addressReference,
        parking: profile.parking,
        ...(profile.latitude !== null && profile.longitude !== null
          ? { latitude: profile.latitude, longitude: profile.longitude }
          : { latitude: null, longitude: null }),
      },
      paymentMethods: known(PAYMENT_METHODS, profile.paymentMethods),
      amenities: known(AMENITIES, profile.amenities),
      reviews: {
        ...(profile.googleRating !== null && profile.googleReviewCount !== null
          ? { rating: profile.googleRating, count: profile.googleReviewCount }
          : { rating: null, count: null }),
        url: profile.googleReviewsUrl,
      },
      openingHours: mergeOpeningHours(shifts),
      booking: {
        slotStepMin: profile.slotStepMin,
        leadTimeMin: profile.leadTimeMin,
        horizonDays: profile.horizonDays,
        changeCutoffMin: profile.changeCutoffMin,
        lateToleranceMin: profile.lateToleranceMin,
      },
    };
  }

  /** Serviços ativos em ordem, cada um com os profissionais ativos que o fazem e, se for combo, as partes (vazio se alguma estiver inativa). */
  async services(): Promise<ServicesResponse> {
    const [items, links] = await Promise.all([
      this.reader.listActiveServices(),
      this.reader.listActiveLinks(),
    ]);
    return {
      services: items.map((service) => ({
        ...service,
        comboOf: service.comboOf.every((id) => items.some((item) => item.id === id)) ? service.comboOf : [],
        professionalIds: links
          .filter((link) => link.serviceId === service.id)
          .map((link) => link.professionalId),
      })),
    };
  }

  /** Profissionais ativos em ordem, cada um com os serviços ativos que faz. */
  async professionals(): Promise<ProfessionalsResponse> {
    const [items, links] = await Promise.all([
      this.reader.listActiveProfessionals(),
      this.reader.listActiveLinks(),
    ]);
    return {
      professionals: items.map((professional) => ({
        ...professional,
        serviceIds: links
          .filter((link) => link.professionalId === professional.id)
          .map((link) => link.serviceId),
      })),
    };
  }

  /** Fotos da galeria de trabalhos, em ordem; foto de profissional inativo fica sem profissional. */
  async gallery(): Promise<GalleryResponse> {
    return { photos: await this.reader.listGalleryPhotos() };
  }

  /** Perguntas frequentes do estabelecimento, em ordem. */
  async faq(): Promise<FaqResponse> {
    return { items: await this.reader.listFaqItems() };
  }
}
