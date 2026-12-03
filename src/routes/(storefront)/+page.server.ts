import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { products } from '$lib/server/db/schema';
import { eq, desc, and } from 'drizzle-orm';

export const load: PageServerLoad = async ({ locals }) => {
  // store is guaranteed by layout load
  const storeId = locals.store!.id;

  // Featured: up to 8 published products, newest first
  const featuredRows = await db
    .select()
    .from(products)
    .where(and(eq(products.storeId, storeId), eq(products.isPublished, true)))
    .orderBy(desc(products.createdAt))
    .limit(8);

  // Attach first image from JSONB
  type ProductImage = { url: string; alt?: string; order: number };
  const featured = featuredRows.map((p) => {
    const imgs = (p.images as ProductImage[]) ?? [];
    return { ...p, imageUrl: imgs[0]?.url ?? null };
  });

  // `categories` for the grid comes from the storefront layout load (same query)
  return { featured };
};
