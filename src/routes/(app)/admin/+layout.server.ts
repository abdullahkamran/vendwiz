import { redirect } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { stores } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { storeBaseUrl } from '$lib/server/orderEmail';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	// Must be authenticated
	if (!locals.user) {
		throw redirect(302, '/login');
	}

	// Must have an active store. adminStoreHook already loaded the user's own store; only query
	// when locals.store is something else (e.g. admin opened on a storefront subdomain).
	const userId = locals.user.id;
	const store =
		locals.store?.ownerId === userId
			? locals.store
			: await db.query.stores.findFirst({ where: eq(stores.ownerId, userId) });

	if (!store || !store.isActive) {
		throw redirect(302, '/onboarding');
	}

	return {
		store,
		// Public storefront URL; respects VITE_ROOT_DOMAIN and the /store/<slug> dev fallback
		storeUrl: storeBaseUrl(store.subdomain),
		user: locals.user
	};
};
