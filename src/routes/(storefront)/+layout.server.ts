import type { LayoutServerLoad } from './$types';
import { redirect, error } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { categories } from '$lib/server/db/schema';
import { eq, asc, and } from 'drizzle-orm';
import { deriveBasePath } from '$lib/utils/storefront-path';
import { storeHasReels } from '$lib/server/productReels';
import { storePolicySlugs } from '$lib/server/storePolicies';

export const load: LayoutServerLoad = async ({ locals, url }) => {
  if (!locals.isStorefront || !locals.store) {
    // Not on a storefront subdomain — redirect to the auth flow
    throw redirect(302, `/login`);
  }

  const store = locals.store;

  if (store.isActive === false) throw error(404, 'Store not found');

  // Categories for the nav drawer (pages read them from here too), whether the store has
  // reels (reels only appear in the menus once there is at least one to show), and which policy
  // pages it has (the footer links only those). Run in parallel.
  const [storeCategories, hasReels, policies] = await Promise.all([
    db
      .select()
      .from(categories)
      .where(and(eq(categories.storeId, store.id), eq(categories.isDefault, false)))
      .orderBy(asc(categories.sortOrder), asc(categories.createdAt)),
    storeHasReels(store.id),
    storePolicySlugs(store.id)
  ]);

  // Derive basePath: non-empty only on path-based access (e.g. /store/mystore).
  // On subdomain access the original pathname is / or /products etc., so no match.
  const basePath = deriveBasePath(url.pathname);

  return {
    store,
    categories: storeCategories,
    hasReels,
    policies,
    basePath
  };
};
