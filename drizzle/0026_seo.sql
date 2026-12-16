-- Search engine details (see src/lib/seo.ts):
-- country: ISO 3166-1 alpha-2 code of the country the store ships to, named in Google's shipping and
--   return structured data. Null = not set; that data is left out.
-- return_days: days a customer has to return an item. Null = not stated, 0 = no returns.
-- google_site_verification: the Search Console HTML-tag token, output as
--   <meta name="google-site-verification"> on the storefront.
ALTER TABLE "stores" ADD COLUMN IF NOT EXISTS "country" text;
ALTER TABLE "stores" ADD COLUMN IF NOT EXISTS "return_days" integer;
ALTER TABLE "stores" ADD COLUMN IF NOT EXISTS "google_site_verification" text;
