import { z } from 'zod';
import { MAX_SERVICES_PER_BOOKING } from './booking.js';
import type { BookingStatus } from './booking.js';

export const STAFF_ROLES = ['admin', 'professional'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const loginBodySchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(200),
});

export type LoginBody = z.infer<typeof loginBodySchema>;

export const logoutQuerySchema = z.object({ all: z.enum(['0', '1']).optional() });

export interface StaffUserView {
  id: string;
  email: string;
  role: StaffRole;
  professionalId: string | null;
  name: string;
}

export interface SessionResponse {
  user: StaffUserView;
}

export const adminAgendaQuerySchema = z.object({
  date: z.iso.date(),
  professionalId: z.uuid().optional(),
});

export type AdminAgendaQuery = z.infer<typeof adminAgendaQuerySchema>;

export interface AdminShiftView {
  start: string;
  end: string;
}

export interface AdminTimeOffView {
  startsAt: string;
  endsAt: string;
  reason: string | null;
}

export interface AdminProfessionalDay {
  id: string;
  name: string;
  photoUrl: string | null;
  shifts: AdminShiftView[];
  timeOff: AdminTimeOffView[];
}

export interface AdminBookingView {
  id: string;
  professionalId: string;
  startsAt: string;
  endsAt: string;
  status: BookingStatus;
  source: 'public' | 'staff';
  services: { id: string; name: string }[];
  priceCents: number;
  customer: { name: string; phone: string };
  notes: string | null;
  cancelledBy: 'customer' | 'staff' | null;
}

export interface AdminDayResponse {
  date: string;
  timeZone: string;
  professionals: AdminProfessionalDay[];
  bookings: AdminBookingView[];
}

export interface AdminBookingResponse {
  booking: AdminBookingView;
}

export const adminCreateBookingBodySchema = z.object({
  serviceIds: z
    .array(z.uuid())
    .min(1)
    .max(MAX_SERVICES_PER_BOOKING)
    .refine((ids) => new Set(ids).size === ids.length, { message: 'serviços repetidos' }),
  professionalId: z.uuid(),
  startsAt: z.iso.datetime({ offset: true }),
  customer: z.object({
    name: z.string().trim().min(2).max(60),
    phone: z.string().trim().min(1).max(30),
  }),
  notes: z.string().trim().max(280).optional(),
});

export type AdminCreateBookingBody = z.infer<typeof adminCreateBookingBodySchema>;

export const adminRescheduleBodySchema = z.object({
  startsAt: z.iso.datetime({ offset: true }),
  professionalId: z.uuid().optional(),
});

export type AdminRescheduleBody = z.infer<typeof adminRescheduleBodySchema>;

export const adminStatusBodySchema = z.object({
  status: z.enum(['completed', 'no_show']),
});

export type AdminStatusBody = z.infer<typeof adminStatusBodySchema>;

export const adminSlotsQuerySchema = z.object({
  date: z.iso.date(),
  serviceIds: z
    .string()
    .transform((value) => value.split(','))
    .pipe(
      z
        .array(z.uuid())
        .min(1)
        .max(MAX_SERVICES_PER_BOOKING)
        .refine((ids) => new Set(ids).size === ids.length, { message: 'serviços repetidos' }),
    ),
  professionalId: z.uuid(),
  excludeBookingId: z.uuid().optional(),
});

export type AdminSlotsQuery = z.infer<typeof adminSlotsQuerySchema>;

export const adminBookingParamsSchema = z.object({ id: z.uuid() });
