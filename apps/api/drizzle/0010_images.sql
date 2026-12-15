CREATE TABLE "images" (
	"id" text PRIMARY KEY NOT NULL,
	"bytes" "bytea" NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"size_bytes" integer NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "images_id_sha256" CHECK ("images"."id" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE INDEX "images_created_at_idx" ON "images" USING btree ("created_at");