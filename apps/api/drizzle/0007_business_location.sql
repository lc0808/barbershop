ALTER TABLE "business_settings" ADD COLUMN "address_reference" text;--> statement-breakpoint
ALTER TABLE "business_settings" ADD COLUMN "parking" text;--> statement-breakpoint
ALTER TABLE "business_settings" ADD COLUMN "latitude" double precision;--> statement-breakpoint
ALTER TABLE "business_settings" ADD COLUMN "longitude" double precision;--> statement-breakpoint
ALTER TABLE "business_settings" ADD COLUMN "payment_methods" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "business_settings" ADD COLUMN "amenities" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "business_settings" ADD COLUMN "late_tolerance_min" integer;