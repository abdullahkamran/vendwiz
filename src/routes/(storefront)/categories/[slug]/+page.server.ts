import type { PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { categories } from '$lib/server/db/schema';
import { loadProductListing, type ListingCategory } from '$lib/server/productListing';

/**
 * A category's own page, /categories/<slug>: the product list with the category pinned, under the
 * category's name, description and image, so each category can be found in search on its own.
 * Its products include those of its subcategories, as with ?category= on /products.
 */
export const load: PageServerLoad = async ({ locals, url, params }) => {
  if (!locals.store) throw error(404, 'Store not found');
  const storeId = locals.store.id;

  const [category] = await db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
      imageUrl: categories.imageUrl,
      parentId: categories.parentId
    })
    .from(categories)
    .where(and(eq(categories.storeId, storeId), eq(categories.slug, params.slug), eq(categories.isDefault, false)))
    .orderBy(asc(categories.createdAt))
    .limit(1);
  if (!category) throw error(404, 'Category not found');

  return {
    ...(await loadProductListing(storeId, url, [category.id])),
    category: category as ListingCategory | null
  };
};
