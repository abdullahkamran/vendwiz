import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { stores } from '$lib/server/db/schema';
import { createStoreCache, type StoreRow } from '$lib/server/storeCache';
import { toggleWww } from '$lib/customDomain';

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

// Custom domain (request host) → that store's subdomain. Holding only the subdomain means edits
// to the store are picked up through the subdomain cache above; only domain changes need
// invalidateDomain(). Unknown hosts are cached as misses, like unknown subdomains.
const domainCache = createStoreCache<string>(async (host) => {
	const rows = await db
		.select({ subdomain: stores.subdomain, customDomain: stores.customDomain })
		.from(stores)
		.where(and(inArray(stores.customDomain, [host, toggleWww(host)]), isNotNull(stores.customDomainVerifiedAt)));
	const row = rows.find((r) => r.customDomain === host) ?? rows[0];
	return row?.subdomain ?? null;
});

/** The store whose verified custom domain is `host` (or `host` with/without "www."), cached. */
export async function getStoreByDomain(host: string): Promise<StoreRow | null> {
	const subdomain = await domainCache.get(host);
	return subdomain ? getStoreBySubdomain(subdomain) : null;
}

/** Drop cached lookups for a custom domain, both with and without "www.". Call after it changes. */
export function invalidateDomain(domain: string | null | undefined) {
	if (!domain) return;
	domainCache.invalidate(domain);
	domainCache.invalidate(toggleWww(domain));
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
		.returning({ subdomain: stores.subdomain, customDomain: stores.customDomain });
	for (const { subdomain, customDomain } of updated) {
		storeCache.invalidate(subdomain);
		invalidateDomain(customDomain);
	}
}
