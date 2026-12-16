import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { POLICY_TYPES, storePolicies } from '$lib/server/db/schema';

/** Policy pages as they appear in storefront URLs: /policies/<slug>. */
export const POLICY_SLUGS = ['return', 'shipping', 'terms', 'faq', 'privacy'] as const;
export type PolicySlug = (typeof POLICY_SLUGS)[number];

const SLUG_OF: Record<string, PolicySlug> = { return_refund: 'return', shipping: 'shipping', terms: 'terms', faq: 'faq' };

/**
 * The content pages a store actually has: its policy pages, in footer order, and whether it has
 * written its About page. The privacy policy is always there (a standard one is shown until the
 * owner writes their own); the other policies only once they have content, since
 * /policies/<slug> is a 404 without it. An About page without content is a placeholder.
 */
export async function storeContentPages(storeId: string): Promise<{ policies: PolicySlug[]; hasAbout: boolean }> {
	const rows = await db
		.select({ type: storePolicies.type })
		.from(storePolicies)
		.where(
			and(
				eq(storePolicies.storeId, storeId),
				inArray(storePolicies.type, [...POLICY_TYPES, 'about']),
				sql`length(trim(${storePolicies.content})) > 0`
			)
		);
	const present = new Set<PolicySlug>(['privacy', ...rows.map((r) => SLUG_OF[r.type]).filter(Boolean)]);
	return {
		policies: POLICY_SLUGS.filter((s) => present.has(s)),
		hasAbout: rows.some((r) => r.type === 'about')
	};
}

/** The policy pages a store has, in footer order. See storeContentPages. */
export async function storePolicySlugs(storeId: string): Promise<PolicySlug[]> {
	return (await storeContentPages(storeId)).policies;
}
