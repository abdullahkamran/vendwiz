-- YouTube and TikTok links shown in the storefront footer next to WhatsApp / Instagram / Facebook.
ALTER TABLE "stores" ADD COLUMN IF NOT EXISTS "youtube" text;
ALTER TABLE "stores" ADD COLUMN IF NOT EXISTS "tiktok" text;
-- Extra shipping per item for large orders: more than per_item_shipping_min_items items in the cart
-- adds per_item_shipping_fee for every item. Both null = off.
ALTER TABLE "stores" ADD COLUMN IF NOT EXISTS "per_item_shipping_min_items" integer;
ALTER TABLE "stores" ADD COLUMN IF NOT EXISTS "per_item_shipping_fee" numeric(10, 2);
ALTER TABLE "stores" ADD COLUMN IF NOT EXISTS "show_per_item_shipping_rule" boolean NOT NULL DEFAULT true;
