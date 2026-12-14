import type { BusyInterval, Instant, WorkingInterval } from '@barbershop/core';

export interface Clock {
  now(): Instant;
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
