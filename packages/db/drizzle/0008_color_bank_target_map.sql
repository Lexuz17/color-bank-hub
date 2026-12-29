ALTER TABLE "prototype_requests" ADD COLUMN "target_labels" jsonb;--> statement-breakpoint
ALTER TABLE "prototype_requests" ADD COLUMN "target_map" jsonb;--> statement-breakpoint
ALTER TABLE "prototype_requests" ADD COLUMN "result_photo_keys" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "prototype_requests" DROP COLUMN "result_photo_url";