export interface OpeningHoursView {
  weekday: number;
  open: string;
  close: string;
}

export interface BusinessResponse {
  name: string;
  timeZone: string;
  address: { line: string | null; city: string | null };
  contacts: { whatsapp: string | null; instagram: string | null };
  images: { hero: string | null; services: string | null; place: string | null };
  openingHours: OpeningHoursView[];
  booking: { slotStepMin: number; leadTimeMin: number; horizonDays: number; changeCutoffMin: number };
}

export interface CatalogServiceView {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceCents: number;
  category: string | null;
  includes: string[];
  popular: boolean;
  comboOf: string[];
  professionalIds: string[];
}

export interface ServicesResponse {
  services: CatalogServiceView[];
}

export interface CatalogProfessionalView {
  id: string;
  name: string;
  photoUrl: string | null;
  specialty: string | null;
  careerStartYear: number | null;
  instagram: string | null;
  serviceIds: string[];
}

export interface ProfessionalsResponse {
  professionals: CatalogProfessionalView[];
}

export interface GalleryPhotoView {
  id: string;
  imageUrl: string;
  alt: string;
  style: string;
  professionalId: string | null;
}

export interface GalleryResponse {
  photos: GalleryPhotoView[];
}
