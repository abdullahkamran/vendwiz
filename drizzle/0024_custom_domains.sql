-- A merchant's own domain for their storefront (e.g. "mystore.com"), served once verified.
-- See src/lib/customDomain.ts and docs/CUSTOM_DOMAINS.md.
ALTER TABLE "stores" ADD COLUMN IF NOT EXISTS "custom_domain" text;
ALTER TABLE "stores" ADD COLUMN IF NOT EXISTS "custom_domain_verified_at" timestamp;
DO $$ BEGIN
	ALTER TABLE "stores" ADD CONSTRAINT "stores_custom_domain_unique" UNIQUE ("custom_domain");
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;
