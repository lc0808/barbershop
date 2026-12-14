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
  openingHours: OpeningHoursView[];
  booking: { slotStepMin: number; leadTimeMin: number; horizonDays: number; changeCutoffMin: number };
}

export interface CatalogServiceView {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceCents: number;
  professionalIds: string[];
}

export interface ServicesResponse {
  services: CatalogServiceView[];
}

export interface CatalogProfessionalView {
  id: string;
  name: string;
  serviceIds: string[];
}

export interface ProfessionalsResponse {
  professionals: CatalogProfessionalView[];
}
