import type { PageServerLoad } from './$types';
import { loadProductListing, type ListingCategory } from '$lib/server/productListing';

export const load: PageServerLoad = async ({ locals, url }) => {
  // `category` is set on the category pages, which render this same page (see categories/[slug])
  return { ...(await loadProductListing(locals.store!.id, url)), category: null as ListingCategory | null };
};
