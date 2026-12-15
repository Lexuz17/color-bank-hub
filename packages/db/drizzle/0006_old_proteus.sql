ALTER TABLE "product_formats" ADD COLUMN "allow_cross_base_benchmark" boolean DEFAULT false NOT NULL;
UPDATE "product_formats" SET "allow_cross_base_benchmark" = true WHERE "name" = 'Blush';
