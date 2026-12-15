import type { BusyInterval, Instant, WorkingInterval } from '@barbershop/core';

export interface Clock {
  now(): Instant;
}

/** Sorteio criptográfico de inteiros em [0, max). */
export interface RandomSource {
  pick(max: number): number;
}

export interface TokenService {
  generate(): string;
  hash(token: string): string;
}

export interface AppLogger {
  info(context: object, message: string): void;
  warn(context: object, message: string): void;
}

export interface BusinessSettings {
  name: string;
  timeZone: string;
  slotStepMin: number;
  leadTimeMin: number;
  horizonDays: number;
  bufferMin: number;
  maxActiveBookingsPerPhone: number;
  changeCutoffMin: number;
}

export interface ProfessionalRecord {
  id: string;
  name: string;
  sortOrder: number;
}

export interface ServiceRecord {
  id: string;
  name: string;
  durationMin: number;
  priceCents: number;
}

export interface ScheduleReader {
  getSettings(): Promise<BusinessSettings>;
  findActiveServices(ids: readonly string[]): Promise<ServiceRecord[]>;
  findActiveProfessional(id: string): Promise<ProfessionalRecord | null>;
  listProfessionalsOffering(serviceIds: readonly string[]): Promise<ProfessionalRecord[]>;
  getWorkingIntervals(professionalId: string, weekday: number): Promise<WorkingInterval[]>;
  getBusy(
    professionalId: string,
    from: Instant,
    to: Instant,
    excludeBookingId?: string,
  ): Promise<BusyInterval[]>;
  countActiveBookings(
    professionalId: string,
    from: Instant,
    to: Instant,
    excludeBookingId?: string,
  ): Promise<number>;
}

export interface NewBooking {
  professionalId: string;
  customer: { phone: string; name: string };
  services: readonly ServiceRecord[];
  startsAt: Instant;
  endsAt: Instant;
  occupiedUntil: Instant;
  source: 'public' | 'staff';
  notes: string | null;
  manageTokenHash: string;
  createdAt: Instant;
  phoneLimit: number | null;
}

export interface BookingDetails {
  id: string;
  startsAt: Instant;
  endsAt: Instant;
  professionalName: string;
  serviceNames: string[];
}

export type BookingStatus = 'confirmed' | 'completed' | 'no_show' | 'cancelled';

export interface ManagedBooking {
  id: string;
  status: BookingStatus;
  professional: ProfessionalRecord;
  startsAt: Instant;
  endsAt: Instant;
  services: ServiceRecord[];
  customer: { name: string; phone: string };
  notes: string | null;
}

export interface NewSchedule {
  professionalId: string;
  startsAt: Instant;
  endsAt: Instant;
  occupiedUntil: Instant;
}

export interface BookingWriter {
  insert(booking: NewBooking): Promise<{ id: string }>;
  findByTokenHash(tokenHash: string): Promise<BookingDetails | null>;
  findManaged(tokenHash: string): Promise<ManagedBooking | null>;
  cancel(bookingId: string): Promise<boolean>;
  reschedule(bookingId: string, schedule: NewSchedule): Promise<boolean>;
}

export type StaffRole = 'admin' | 'professional';

/** Quem fez a requisição no painel: identifica o usuário e limita o que ele pode ver. */
export interface Actor {
  userId: string;
  role: StaffRole;
  professionalId: string | null;
}

export interface StaffUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  role: StaffRole;
  professionalId: string | null;
  name: string;
  active: boolean;
}

export interface StaffSessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: number;
  lastSeenAt: number;
}

/** Hash de senha lento e com sal (argon2id em produção). */
export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(hash: string, plain: string): Promise<boolean>;
}

export interface StaffMemberRecord {
  id: string;
  email: string;
  role: StaffRole;
  professionalId: string | null;
  name: string;
  active: boolean;
}

/** Acessos da equipe mantidos pelo admin; trocar senha ou desativar encerra as sessões do usuário. */
export interface StaffAdminStore {
  listStaff(): Promise<StaffMemberRecord[]>;
  insertUser(user: {
    email: string;
    passwordHash: string;
    role: StaffRole;
    professionalId: string | null;
  }): Promise<string>;
  setPassword(id: string, passwordHash: string): Promise<void>;
  setActive(id: string, active: boolean): Promise<void>;
  emailTaken(email: string): Promise<boolean>;
  professionalActive(id: string): Promise<boolean | null>;
}

/** Usuários da equipe e suas sessões. */
export interface StaffStore {
  findUserByEmail(email: string): Promise<StaffUserRecord | null>;
  findUserById(id: string): Promise<StaffUserRecord | null>;
  createSession(session: Omit<StaffSessionRecord, 'id'>): Promise<void>;
  findSession(tokenHash: string): Promise<StaffSessionRecord | null>;
  touchSession(id: string, expiresAt: number, lastSeenAt: number): Promise<void>;
  deleteSession(id: string): Promise<void>;
  deleteUserSessions(userId: string): Promise<void>;
}

export interface AgendaProfessional {
  id: string;
  name: string;
  photoUrl: string | null;
  shifts: { start: string; end: string }[];
  timeOff: {
    id: string;
    professionalId: string | null;
    startsAt: number;
    endsAt: number;
    reason: string | null;
  }[];
}

export interface AgendaBooking {
  id: string;
  professionalId: string;
  startsAt: number;
  endsAt: number;
  status: BookingStatus;
  source: 'public' | 'staff';
  services: { id: string; name: string; priceCents: number }[];
  customer: { name: string; phone: string };
  notes: string | null;
  cancelledBy: 'customer' | 'staff' | null;
}

/** Leitura da agenda de um dia para o painel (inclui dados do cliente: só para a equipe). */
export interface AdminAgendaReader {
  day(query: {
    from: number;
    to: number;
    weekday: number;
    professionalId: string | null;
  }): Promise<{ professionals: AgendaProfessional[]; bookings: AgendaBooking[] }>;
  booking(id: string): Promise<AgendaBooking | null>;
  customerNameByPhone(phone: string): Promise<string | null>;
  confirmedOverlapping(query: {
    from: number;
    to: number;
    professionalId: string | null;
  }): Promise<AgendaBooking[]>;
}

export interface TimeOffRecord {
  id: string;
  professionalId: string | null;
  startsAt: number;
  endsAt: number;
  reason: string | null;
}

export interface WeeklyShiftRecord {
  weekday: number;
  start: string;
  end: string;
}

/** Expediente semanal de cada profissional. */
export interface WorkingHoursStore {
  weekly(professionalId: string): Promise<WeeklyShiftRecord[]>;
  replace(professionalId: string, shifts: readonly WeeklyShiftRecord[]): Promise<void>;
}

export interface AdminServiceRecord {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceCents: number;
  active: boolean;
  sortOrder: number;
  category: string | null;
  includes: string[];
  popular: boolean;
  comboOf: string[];
  professionalIds: string[];
}

export type ServiceInput = Omit<AdminServiceRecord, 'id' | 'sortOrder'>;

/** Catálogo mantido pelo admin: serviços (com quem faz) e a ordem no site. */
export interface CatalogAdminStore {
  listServices(): Promise<AdminServiceRecord[]>;
  insertService(service: ServiceInput): Promise<string>;
  updateService(id: string, service: ServiceInput): Promise<boolean>;
  orderServices(ids: readonly string[]): Promise<void>;
  professionalsExist(ids: readonly string[]): Promise<boolean>;
  servicesExist(ids: readonly string[]): Promise<boolean>;
  listProfessionals(): Promise<AdminProfessionalRecord[]>;
  insertProfessional(professional: ProfessionalInput): Promise<string>;
  updateProfessional(id: string, professional: ProfessionalInput): Promise<boolean>;
  orderProfessionals(ids: readonly string[]): Promise<void>;
}

export interface AdminProfessionalRecord {
  id: string;
  name: string;
  photoUrl: string | null;
  specialty: string | null;
  careerStartYear: number | null;
  instagram: string | null;
  active: boolean;
  sortOrder: number;
  serviceIds: string[];
  hasHours: boolean;
  access: { userId: string; email: string; active: boolean } | null;
}

export type ProfessionalInput = Pick<
  AdminProfessionalRecord,
  'name' | 'specialty' | 'careerStartYear' | 'instagram' | 'active' | 'serviceIds'
>;

export interface AdminSettingsRecord {
  name: string;
  timeZone: string;
  whatsapp: string | null;
  instagram: string | null;
  addressLine: string | null;
  city: string | null;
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
  slotStepMin: number;
  leadTimeMin: number;
  horizonDays: number;
  bufferMin: number;
  maxActiveBookingsPerPhone: number;
  changeCutoffMin: number;
}

export interface FaqRecord {
  id: string;
  question: string;
  answer: string;
}

/** Configurações da barbearia e perguntas frequentes mantidas pelo admin. */
export interface SettingsAdminStore {
  readSettings(): Promise<AdminSettingsRecord>;
  updateSettings(settings: Omit<AdminSettingsRecord, 'timeZone'>): Promise<void>;
  listFaq(): Promise<FaqRecord[]>;
  insertFaq(item: Omit<FaqRecord, 'id'>): Promise<string>;
  updateFaq(id: string, item: Omit<FaqRecord, 'id'>): Promise<boolean>;
  deleteFaq(id: string): Promise<boolean>;
  orderFaq(ids: readonly string[]): Promise<void>;
}

export interface StoredImage {
  bytes: Uint8Array;
  width: number;
  height: number;
  sizeBytes: number;
}

/** Converte a foto enviada em WebP reduzido e sem metadados. */
export interface ImageProcessor {
  process(input: Uint8Array): Promise<{ bytes: Uint8Array; width: number; height: number }>;
}

/** Imagens enviadas pelo painel; "em uso" = referenciada por profissional, fotos do site ou galeria. */
export interface ImageStore {
  save(image: {
    id: string;
    bytes: Uint8Array;
    width: number;
    height: number;
    createdAt: number;
  }): Promise<void>;
  find(id: string): Promise<StoredImage | null>;
  deleteIfUnused(ids: readonly string[]): Promise<number>;
  deleteUnusedOlderThan(before: number): Promise<number>;
}

export interface GalleryRecord {
  id: string;
  imageUrl: string;
  alt: string;
  style: string;
  professionalId: string | null;
}

export interface SiteImages {
  hero: string | null;
  services: string | null;
  place: string | null;
}

/**
 * Onde as fotos são usadas (profissional, site, galeria). Cada troca grava e apaga, na mesma transação, as imagens
 * antigas informadas que ficaram sem uso.
 */
export interface PhotoAdminStore {
  imageExists(id: string): Promise<boolean>;
  professionalPhoto(id: string): Promise<{ photoUrl: string | null } | null>;
  setProfessionalPhoto(id: string, photoUrl: string | null, release: readonly string[]): Promise<void>;
  siteImages(): Promise<SiteImages>;
  setSiteImages(images: SiteImages, release: readonly string[]): Promise<void>;
  listGallery(): Promise<GalleryRecord[]>;
  insertGallery(photo: Omit<GalleryRecord, 'id'>): Promise<string>;
  updateGallery(id: string, photo: Pick<GalleryRecord, 'alt' | 'style' | 'professionalId'>): Promise<boolean>;
  deleteGallery(id: string, release: readonly string[]): Promise<boolean>;
  orderGallery(ids: readonly string[]): Promise<void>;
  professionalExists(id: string): Promise<boolean>;
}

/** Bloqueios de agenda (folgas, feriados) mantidos pela equipe. */
export interface TimeOffStore {
  listEndingAfter(after: number, professionalId: string | null): Promise<TimeOffRecord[]>;
  insert(record: Omit<TimeOffRecord, 'id'>): Promise<TimeOffRecord>;
  find(id: string): Promise<TimeOffRecord | null>;
  remove(id: string): Promise<boolean>;
}

export interface StaffBookingRecord {
  id: string;
  professionalId: string;
  status: BookingStatus;
  startsAt: number;
  services: ServiceRecord[];
}

/** Operações da equipe sobre um agendamento pelo id (o cliente usa o token). */
export interface StaffBookingWriter {
  findForStaff(id: string): Promise<StaffBookingRecord | null>;
  cancelByStaff(id: string): Promise<boolean>;
  markStatus(id: string, status: 'completed' | 'no_show'): Promise<boolean>;
}
