CREATE TABLE "gallery_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"image_url" text NOT NULL,
	"alt" text NOT NULL,
	"style" text NOT NULL,
	"professional_id" uuid,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "professionals" ADD COLUMN "specialty" text;--> statement-breakpoint
ALTER TABLE "professionals" ADD COLUMN "career_start_year" smallint;--> statement-breakpoint
ALTER TABLE "professionals" ADD COLUMN "instagram" text;--> statement-breakpoint
ALTER TABLE "gallery_photos" ADD CONSTRAINT "gallery_photos_professional_id_professionals_id_fk" FOREIGN KEY ("professional_id") REFERENCES "public"."professionals"("id") ON DELETE set null ON UPDATE no action;