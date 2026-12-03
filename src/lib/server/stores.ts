import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { stores } from '$lib/server/db/schema';
import { createStoreCache, type StoreRow } from '$lib/server/storeCache';

// The owner row is deliberately not loaded: the storefront layout sends `store` to the
// browser, and the owner's name/email must not end up in public page data.
const storeCache = createStoreCache(async (subdomain) => {
	const row = await db.query.stores.findFirst({ where: eq(stores.subdomain, subdomain) });
	return row ?? null;
});

/** The store served at `<subdomain>.<root domain>` or `/store/<subdomain>`, cached. */
export function getStoreBySubdomain(subdomain: string): Promise<StoreRow | null> {
	return storeCache.get(subdomain);
}

/** Drop a cached storefront lookup, e.g. right after creating a store on that subdomain. */
export function invalidateStore(subdomain: string) {
	storeCache.invalidate(subdomain);
}

type StoreUpdate = Partial<typeof stores.$inferInsert>;

/**
 * Update a store and evict it from the storefront cache. Use this for every write to
 * `stores` so storefronts show the change immediately. `updatedAt` is set automatically.
 */
export async function updateStore(
	where: { id: string } | { ownerId: string },
	values: StoreUpdate
): Promise<void> {
	const condition = 'id' in where ? eq(stores.id, where.id) : eq(stores.ownerId, where.ownerId);
	const updated = await db
		.update(stores)
		.set({ ...values, updatedAt: new Date() })
		.where(condition)
		.returning({ subdomain: stores.subdomain });
	for (const { subdomain } of updated) storeCache.invalidate(subdomain);
}
