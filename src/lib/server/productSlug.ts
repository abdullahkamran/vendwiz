import { and, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { categories, products } from '$lib/server/db/schema';
import { productSlugBase, withSlugSuffix } from '$lib/utils/slug';

/**
 * A URL slug for a new product, made from its title and not used by any other product in the
 * store: the plain title slug ("red-shirt") when it is free, otherwise the title slug with a short
 * random suffix ("red-shirt-k7p2"). Store owners never see or type it.
 *
 * Two products created at the same moment could still pick the same slug; the
 * products_store_slug_unique index rejects the second insert, and the caller retries
 * (see isUniqueViolation).
 */
export async function uniqueProductSlug(storeId: string, title: string): Promise<string> {
	const base = productSlugBase(title);
	for (let attempt = 0; attempt < 8; attempt++) {
		const candidate = attempt === 0 ? base : withSlugSuffix(base);
		const [taken] = await db
			.select({ id: products.id })
			.from(products)
			.where(and(eq(products.storeId, storeId), eq(products.slug, candidate)))
			.limit(1);
		if (!taken) return candidate;
	}
	// Practically unreachable (8 straight collisions); a double suffix is still unique enough
	return withSlugSuffix(withSlugSuffix(base));
}

/** True for a Postgres unique-constraint error (e.g. two products given the same slug). */
export function isUniqueViolation(e: unknown): boolean {
	const err = e as { code?: string; cause?: { code?: string } } | null;
	return err?.code === '23505' || err?.cause?.code === '23505';
}

/**
 * A URL slug for a new category, made from its name and unique among the store's categories
 * (a short random suffix is added when the plain one is taken, so two categories can share a
 * name). Store owners never see or type it.
 */
export async function uniqueCategorySlug(storeId: string, name: string): Promise<string> {
	const plain = productSlugBase(name);
	const base = plain === 'product' ? 'category' : plain;
	for (let attempt = 0; attempt < 8; attempt++) {
		const candidate = attempt === 0 ? base : withSlugSuffix(base);
		const [taken] = await db
			.select({ id: categories.id })
			.from(categories)
			.where(and(eq(categories.storeId, storeId), eq(categories.slug, candidate)))
			.limit(1);
		if (!taken) return candidate;
	}
	return withSlugSuffix(withSlugSuffix(base));
}
