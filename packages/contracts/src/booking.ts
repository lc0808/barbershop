import { z } from 'zod';

export const ANY_PROFESSIONAL = 'any';
export const MAX_SERVICES_PER_BOOKING = 5;

const uniqueServiceIds = z
  .array(z.uuid())
  .min(1)
  .max(MAX_SERVICES_PER_BOOKING)
  .refine((ids) => new Set(ids).size === ids.length, { message: 'serviços repetidos' });

const professionalChoice = z.union([z.uuid(), z.literal(ANY_PROFESSIONAL)]);

export const listSlotsQuerySchema = z.object({
  date: z.iso.date(),
  serviceIds: z
    .string()
    .transform((value) => value.split(','))
    .pipe(uniqueServiceIds),
  professionalId: professionalChoice,
});

export type ListSlotsQuery = z.infer<typeof listSlotsQuerySchema>;

export interface SlotView {
  startsAt: string;
  professionalIds: string[];
}

export interface ListSlotsResponse {
  slots: SlotView[];
}

export const createBookingBodySchema = z.object({
  serviceIds: uniqueServiceIds,
  professionalId: professionalChoice,
  startsAt: z.iso.datetime({ offset: true }),
  customer: z.object({
    name: z.string().trim().min(2).max(60),
    phone: z.string().trim().min(1).max(30),
    notes: z.string().trim().max(280).optional(),
  }),
});

export type CreateBookingBody = z.infer<typeof createBookingBodySchema>;

export interface BookedServiceView {
  id: string;
  name: string;
  durationMin: number;
  priceCents: number;
}

export interface BookingView {
  id: string;
  startsAt: string;
  endsAt: string;
  professional: { id: string; name: string };
  services: BookedServiceView[];
  totalPriceCents: number;
}

export interface CreateBookingResponse {
  booking: BookingView;
  manageToken: string;
  icsUrl: string;
}

export const rescheduleBodySchema = z.object({
  startsAt: z.iso.datetime({ offset: true }),
  professionalId: professionalChoice.optional(),
});

export type RescheduleBody = z.infer<typeof rescheduleBodySchema>;

export type BookingStatus = 'confirmed' | 'completed' | 'no_show' | 'cancelled';

export interface ManagedBookingView extends BookingView {
  status: BookingStatus;
  customer: { name: string; phoneMasked: string };
  notes: string | null;
}

export interface ManageBookingResponse {
  booking: ManagedBookingView;
  canChange: boolean;
  changeDeadline: string;
  business: { name: string; timeZone: string };
}
