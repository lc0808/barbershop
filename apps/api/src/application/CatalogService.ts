import type {
  BusinessResponse,
  GalleryPhotoView,
  GalleryResponse,
  ProfessionalsResponse,
  ServicesResponse,
} from '@barbershop/contracts';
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
}

export interface CatalogProfessional {
  id: string;
  name: string;
  photoUrl: string | null;
  specialty: string | null;
  careerStartYear: number | null;
  instagram: string | null;
}

export interface CatalogLink {
  professionalId: string;
  serviceId: string;
}

export interface CatalogReader {
  getBusinessProfile(): Promise<BusinessProfile>;
  listActiveServices(): Promise<
    { id: string; name: string; description: string | null; durationMin: number; priceCents: number }[]
  >;
  listActiveProfessionals(): Promise<CatalogProfessional[]>;
  listGalleryPhotos(): Promise<GalleryPhotoView[]>;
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
      openingHours: mergeOpeningHours(shifts),
      booking: {
        slotStepMin: profile.slotStepMin,
        leadTimeMin: profile.leadTimeMin,
        horizonDays: profile.horizonDays,
        changeCutoffMin: profile.changeCutoffMin,
      },
    };
  }

  /** Serviços ativos em ordem, cada um com os profissionais ativos que o fazem. */
  async services(): Promise<ServicesResponse> {
    const [items, links] = await Promise.all([
      this.reader.listActiveServices(),
      this.reader.listActiveLinks(),
    ]);
    return {
      services: items.map((service) => ({
        ...service,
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
}
