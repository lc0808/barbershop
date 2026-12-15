import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  customType,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  uniqueIndex,
  primaryKey,
  real,
  smallint,
  text,
  uuid,
} from 'drizzle-orm/pg-core';

const instant = customType<{ data: number; driverData: string | Date }>({
  dataType: () => 'timestamp with time zone',
  toDriver: (value) => new Date(value).toISOString(),
  fromDriver: (value) => (typeof value === 'string' ? Date.parse(value) : value.getTime()),
});

const bytea = customType<{ data: Uint8Array; driverData: Uint8Array }>({
  dataType: () => 'bytea',
});

export const images = pgTable(
  'images',
  {
    id: text('id').primaryKey(),
    bytes: bytea('bytes').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [
    check('images_id_sha256', sql`${table.id} ~ '^[0-9a-f]{64}$'`),
    index('images_created_at_idx').on(table.createdAt),
  ],
);

export const bookingStatus = pgEnum('booking_status', ['confirmed', 'completed', 'no_show', 'cancelled']);
export const bookingSource = pgEnum('booking_source', ['public', 'staff']);
export const cancelledBy = pgEnum('cancelled_by', ['customer', 'staff']);

export const businessSettings = pgTable(
  'business_settings',
  {
    id: smallint('id').primaryKey().default(1),
    name: text('name').notNull(),
    timeZone: text('time_zone').notNull(),
    slotStepMin: integer('slot_step_min').notNull().default(15),
    leadTimeMin: integer('lead_time_min').notNull().default(60),
    horizonDays: integer('horizon_days').notNull().default(30),
    bufferMin: integer('buffer_min').notNull().default(0),
    maxActiveBookingsPerPhone: integer('max_active_bookings_per_phone').notNull().default(2),
    changeCutoffMin: integer('change_cutoff_min').notNull().default(120),
    addressLine: text('address_line'),
    city: text('city'),
    whatsapp: text('whatsapp'),
    instagram: text('instagram'),
    heroImageUrl: text('hero_image_url'),
    servicesImageUrl: text('services_image_url'),
    placeImageUrl: text('place_image_url'),
    addressReference: text('address_reference'),
    parking: text('parking'),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    paymentMethods: text('payment_methods')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    amenities: text('amenities')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    lateToleranceMin: integer('late_tolerance_min'),
    googleRating: real('google_rating'),
    googleReviewCount: integer('google_review_count'),
    googleReviewsUrl: text('google_reviews_url'),
  },
  (table) => [check('business_settings_single_row', sql`${table.id} = 1`)],
);

export const professionals = pgTable('professionals', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  active: boolean('active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  photoUrl: text('photo_url'),
  specialty: text('specialty'),
  careerStartYear: smallint('career_start_year'),
  instagram: text('instagram'),
});

export const faqItems = pgTable('faq_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  question: text('question').notNull(),
  answer: text('answer').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const galleryPhotos = pgTable('gallery_photos', {
  id: uuid('id').primaryKey().defaultRandom(),
  imageUrl: text('image_url').notNull(),
  alt: text('alt').notNull(),
  style: text('style').notNull(),
  professionalId: uuid('professional_id').references(() => professionals.id, { onDelete: 'set null' }),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const services = pgTable('services', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  description: text('description'),
  durationMin: integer('duration_min').notNull(),
  priceCents: integer('price_cents').notNull(),
  active: boolean('active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  category: text('category'),
  includes: text('includes')
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  popular: boolean('popular').notNull().default(false),
  comboOf: uuid('combo_of')
    .array()
    .notNull()
    .default(sql`'{}'::uuid[]`),
});

export const professionalServices = pgTable(
  'professional_services',
  {
    professionalId: uuid('professional_id')
      .notNull()
      .references(() => professionals.id, { onDelete: 'cascade' }),
    serviceId: uuid('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.professionalId, table.serviceId] })],
);

export const workingHours = pgTable(
  'working_hours',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    professionalId: uuid('professional_id')
      .notNull()
      .references(() => professionals.id, { onDelete: 'cascade' }),
    weekday: smallint('weekday').notNull(),
    startTime: text('start_time').notNull(),
    endTime: text('end_time').notNull(),
  },
  (table) => [
    index('working_hours_professional_weekday_idx').on(table.professionalId, table.weekday),
    check('working_hours_weekday_range', sql`${table.weekday} between 0 and 6`),
    check('working_hours_order', sql`${table.startTime} < ${table.endTime}`),
  ],
);

export const timeOff = pgTable(
  'time_off',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    professionalId: uuid('professional_id').references(() => professionals.id, { onDelete: 'cascade' }),
    startsAt: instant('starts_at').notNull(),
    endsAt: instant('ends_at').notNull(),
    reason: text('reason'),
  },
  (table) => [check('time_off_order', sql`${table.startsAt} < ${table.endsAt}`)],
);

export const customers = pgTable('customers', {
  id: uuid('id').primaryKey().defaultRandom(),
  phone: text('phone').notNull().unique(),
  name: text('name').notNull(),
});

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    professionalId: uuid('professional_id')
      .notNull()
      .references(() => professionals.id),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    startsAt: instant('starts_at').notNull(),
    endsAt: instant('ends_at').notNull(),
    occupiedUntil: instant('occupied_until').notNull(),
    status: bookingStatus('status').notNull().default('confirmed'),
    source: bookingSource('source').notNull(),
    manageTokenHash: text('manage_token_hash').notNull().unique(),
    notes: text('notes'),
    cancelledBy: cancelledBy('cancelled_by'),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [
    index('bookings_customer_idx').on(table.customerId),
    check(
      'bookings_order',
      sql`${table.startsAt} < ${table.endsAt} and ${table.endsAt} <= ${table.occupiedUntil}`,
    ),
  ],
);

export const bookingServices = pgTable(
  'booking_services',
  {
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    serviceId: uuid('service_id')
      .notNull()
      .references(() => services.id),
    position: smallint('position').notNull(),
    name: text('name').notNull(),
    durationMin: integer('duration_min').notNull(),
    priceCents: integer('price_cents').notNull(),
  },
  (table) => [primaryKey({ columns: [table.bookingId, table.serviceId] })],
);

export const staffRole = pgEnum('staff_role', ['admin', 'professional']);

export const staffUsers = pgTable(
  'staff_users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: staffRole('role').notNull(),
    professionalId: uuid('professional_id').references(() => professionals.id),
    active: boolean('active').notNull().default(true),
    createdAt: instant('created_at')
      .notNull()
      .default(sql`now()`),
  },
  (table) => [
    uniqueIndex('staff_users_email_unique').on(sql`lower(${table.email})`),
    check(
      'staff_users_professional_link',
      sql`(${table.role} = 'professional') = (${table.professionalId} IS NOT NULL)`,
    ),
  ],
);

export const staffSessions = pgTable(
  'staff_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => staffUsers.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: instant('expires_at').notNull(),
    lastSeenAt: instant('last_seen_at').notNull(),
  },
  (table) => [index('staff_sessions_user_idx').on(table.userId)],
);
