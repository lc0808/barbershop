export const PAYMENT_METHODS = ['pix', 'credit', 'debit', 'cash'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const AMENITIES = ['wifi', 'coffee', 'beer', 'ac', 'accessible', 'kids', 'tv', 'games'] as const;
export type Amenity = (typeof AMENITIES)[number];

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
  location: {
    reference: string | null;
    parking: string | null;
    latitude: number | null;
    longitude: number | null;
  };
  paymentMethods: PaymentMethod[];
  amenities: Amenity[];
  reviews: { rating: number | null; count: number | null; url: string | null };
  openingHours: OpeningHoursView[];
  booking: {
    slotStepMin: number;
    leadTimeMin: number;
    horizonDays: number;
    changeCutoffMin: number;
    lateToleranceMin: number | null;
  };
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

export interface FaqItemView {
  id: string;
  question: string;
  answer: string;
}

export interface FaqResponse {
  items: FaqItemView[];
}
