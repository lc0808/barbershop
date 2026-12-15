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
  id: string;
  professionalId: string | null;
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

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/;
const MAX_TIME_OFF_DAYS = 366;
const DAY_MS = 86_400_000;

/** Horário local "HH:mm" (00:00 a 24:00). */
export const localTimeSchema = z.string().regex(TIME_PATTERN);

export const timeOffPeriodSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('days'), from: z.iso.date(), to: z.iso.date() }).refine((period) => {
    const days = (Date.parse(period.to) - Date.parse(period.from)) / DAY_MS;
    return days >= 0 && days < MAX_TIME_OFF_DAYS;
  }),
  z
    .object({ kind: z.literal('hours'), date: z.iso.date(), start: localTimeSchema, end: localTimeSchema })
    .refine((period) => period.start < period.end),
]);

export type TimeOffPeriodBody = z.infer<typeof timeOffPeriodSchema>;

export const adminTimeOffBodySchema = z.object({
  professionalId: z.uuid().nullable(),
  period: timeOffPeriodSchema,
  reason: z.string().trim().min(1).max(120).optional(),
});

export type AdminTimeOffBody = z.infer<typeof adminTimeOffBodySchema>;

export const adminTimeOffQuerySchema = z.object({ professionalId: z.uuid().optional() });

export const adminTimeOffParamsSchema = z.object({ id: z.uuid() });

export interface AdminTimeOffItem {
  id: string;
  professionalId: string | null;
  startsAt: string;
  endsAt: string;
  reason: string | null;
}

export interface AdminTimeOffListResponse {
  timeOff: AdminTimeOffItem[];
}

export interface AdminTimeOffCreatedResponse {
  timeOff: AdminTimeOffItem;
  conflicts: AdminBookingView[];
}

export interface AdminTimeOffPreviewResponse {
  startsAt: string;
  endsAt: string;
  conflicts: AdminBookingView[];
}

export const adminProfessionalParamsSchema = z.object({ id: z.uuid() });

export const adminWeeklyHoursBodySchema = z.object({
  days: z
    .array(
      z.object({
        weekday: z.number().int().min(0).max(6),
        shifts: z.array(z.object({ start: localTimeSchema, end: localTimeSchema })).max(3),
      }),
    )
    .length(7),
});

export type AdminWeeklyHoursBody = z.infer<typeof adminWeeklyHoursBodySchema>;

export interface AdminWeeklyHoursResponse {
  professionalId: string;
  days: { weekday: number; shifts: AdminShiftView[] }[];
}

export interface AdminWeeklyHoursSavedResponse extends AdminWeeklyHoursResponse {
  conflicts: AdminBookingView[];
}

export interface AdminConflictsResponse {
  conflicts: AdminBookingView[];
}

export const adminCustomerLookupQuerySchema = z.object({ phone: z.string().trim().min(1).max(30) });

export interface AdminCustomerLookupResponse {
  customer: { name: string } | null;
}

const MAX_PRICE_CENTS = 1_000_000;
const MAX_DURATION_MIN = 480;
const DURATION_STEP_MIN = 5;

export const adminServiceBodySchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300).optional(),
  durationMin: z.number().int().min(DURATION_STEP_MIN).max(MAX_DURATION_MIN).multipleOf(DURATION_STEP_MIN),
  priceCents: z.number().int().min(0).max(MAX_PRICE_CENTS),
  category: z.string().trim().max(40).optional(),
  includes: z.array(z.string().trim().min(1).max(60)).max(8),
  popular: z.boolean(),
  comboOf: z.array(z.uuid()).max(10),
  professionalIds: z.array(z.uuid()).max(50),
});

export type AdminServiceBody = z.infer<typeof adminServiceBodySchema>;

export const adminServiceUpdateBodySchema = adminServiceBodySchema.extend({ active: z.boolean() });

export type AdminServiceUpdateBody = z.infer<typeof adminServiceUpdateBodySchema>;

export const adminOrderBodySchema = z.object({ ids: z.array(z.uuid()).min(1).max(200) });

export const adminIdParamsSchema = z.object({ id: z.uuid() });

export interface AdminServiceView {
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

export interface AdminServicesResponse {
  services: AdminServiceView[];
}

export interface AdminServiceResponse {
  service: AdminServiceView;
}

const INSTAGRAM_PATTERN = /^[A-Za-z0-9._]{1,30}$/;

export const adminProfessionalBodySchema = z.object({
  name: z.string().trim().min(2).max(40),
  specialty: z.string().trim().max(60).optional(),
  careerStartYear: z.number().int().min(1950).max(2100).optional(),
  instagram: z.string().trim().regex(INSTAGRAM_PATTERN).optional(),
  serviceIds: z.array(z.uuid()).max(100),
});

export type AdminProfessionalBody = z.infer<typeof adminProfessionalBodySchema>;

export const adminProfessionalUpdateBodySchema = adminProfessionalBodySchema.extend({ active: z.boolean() });

export interface AdminProfessionalView {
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

export interface AdminProfessionalsResponse {
  professionals: AdminProfessionalView[];
}

export interface AdminProfessionalResponse {
  professional: AdminProfessionalView;
}

export interface AdminProfessionalSavedResponse extends AdminProfessionalResponse {
  conflicts: AdminBookingView[];
}

export const adminStaffBodySchema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email()),
    role: z.enum(['admin', 'professional']),
    professionalId: z.uuid().optional(),
  })
  .refine((body) => (body.role === 'professional') === (body.professionalId !== undefined));

export type AdminStaffBody = z.infer<typeof adminStaffBodySchema>;

export const adminStaffUpdateBodySchema = z.object({ active: z.boolean() });

export interface AdminStaffView {
  id: string;
  email: string;
  role: 'admin' | 'professional';
  professionalId: string | null;
  name: string;
  active: boolean;
}

export interface AdminStaffListResponse {
  staff: AdminStaffView[];
}

export interface AdminStaffResponse {
  user: AdminStaffView;
}

export interface AdminStaffCreatedResponse extends AdminStaffResponse {
  temporaryPassword: string;
}

export interface AdminPasswordResetResponse {
  temporaryPassword: string;
}
