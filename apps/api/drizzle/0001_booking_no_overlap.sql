CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_no_overlap" EXCLUDE USING gist (
  "professional_id" WITH =,
  tstzrange("starts_at", "occupied_until", '[)') WITH &&
) WHERE ("status" <> 'cancelled');
