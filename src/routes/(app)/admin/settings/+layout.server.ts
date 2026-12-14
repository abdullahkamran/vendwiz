import { db } from '$lib/server/db';
import { storePolicies } from '$lib/server/db/schema';
import { and, eq, ne } from 'drizzle-orm';
import type { LayoutServerLoad } from './$types';

/**
 * Which settings sections the store owner has filled in, for the ticks on the settings steps.
 * Reruns after every settings save (form actions invalidate all loads), so ticks update straight away.
 */
export const load: LayoutServerLoad = async ({ parent }) => {
	const { store } = await parent();

	const filledPolicies = await db
		.select({ type: storePolicies.type })
		.from(storePolicies)
		.where(and(eq(storePolicies.storeId, store.id), ne(storePolicies.content, '')));

	const setupDone: Record<string, boolean> = {
		general: !!store.name?.trim(),
		social: !!(
			store.whatsapp ||
			store.instagram ||
			store.facebook ||
			store.tiktok ||
			store.youtube ||
			store.contactEmail ||
			store.contactPhone ||
			store.storeLocations?.length
		),
		policies: filledPolicies.length > 0,
		announcement: !!(store.announcementEnabled || store.heroSlides?.length),
		payments: !!store.bankAccountNumber,
		shipping:
			Number(store.shippingFee) > 0 ||
			Number(store.taxRate) > 0 ||
			store.freeShippingThreshold != null ||
			store.perItemShippingMinItems != null,
		domain: !!store.customDomainVerifiedAt
	};

	return { setupDone };
};
