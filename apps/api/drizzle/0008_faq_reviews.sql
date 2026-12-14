CREATE TABLE "faq_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "business_settings" ADD COLUMN "google_rating" real;--> statement-breakpoint
ALTER TABLE "business_settings" ADD COLUMN "google_review_count" integer;--> statement-breakpoint
ALTER TABLE "business_settings" ADD COLUMN "google_reviews_url" text;