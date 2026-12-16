import { error, fail } from '@sveltejs/kit';
import { and, inArray, ne } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { stores } from '$lib/server/db/schema';
import { invalidateDomain, updateStore } from '$lib/server/stores';
import { serverPublicIp, verifyDomainDns } from '$lib/server/customDomain';
import { normalizeDomain, toggleWww } from '$lib/customDomain';
import { parseSiteVerification } from '$lib/seo';
import type { Actions, PageServerLoad } from './$types';

function requireStore(locals: App.Locals) {
	if (!locals.user || !locals.store || locals.store.ownerId !== locals.user.id) throw error(401, 'Unauthorized');
	return locals.store;
}

export const load: PageServerLoad = async ({ locals }) => {
	const store = requireStore(locals);
	return {
		serverIp: serverPublicIp(),
		domain: store.customDomain,
		verifiedAt: store.customDomainVerifiedAt,
		googleSiteVerification: store.googleSiteVerification
	};
};

/**
 * Checks the domain's DNS (and its www / bare twin, for the page's status list) and marks it
 * verified when it points at this server. A failing check never un-verifies a domain: a passing
 * DNS hiccup must not take a live store offline. Removing the domain is the way to switch it off.
 */
async function checkAndMark(storeId: string, domain: string, ip: string, wasVerified: boolean) {
	const twin = toggleWww(domain);
	const [main, other] = await Promise.all([verifyDomainDns(domain, ip), verifyDomainDns(twin, ip)]);
	if (main.ok && !wasVerified) {
		await updateStore({ id: storeId }, { customDomainVerifiedAt: new Date() });
	}
	return { domain, verified: main.ok || wasVerified, checks: { [domain]: main, [twin]: other } };
}

export const actions: Actions = {
	searchConsole: async ({ request, locals }) => {
		const store = requireStore(locals);
		const token = parseSiteVerification(String((await request.formData()).get('googleSiteVerification') ?? ''));
		if (token === undefined) {
			return fail(400, {
				action: 'searchConsole',
				error: 'That doesn\'t look like a Google verification code. Paste the HTML tag Google gives you, or just the code inside content="…".'
			});
		}
		await updateStore({ id: store.id }, { googleSiteVerification: token });
		return { action: 'searchConsole', saved: true };
	},

	save: async ({ request, locals }) => {
		const store = requireStore(locals);
		const ip = serverPublicIp();
		if (!ip) return fail(400, { error: 'Custom domains are not set up on this server yet.' });

		const parsed = normalizeDomain(String((await request.formData()).get('domain') ?? ''));
		if ('error' in parsed) return fail(400, { error: parsed.error });
		const domain = parsed.domain;

		// One domain, with or without www, belongs to one store
		const taken = await db
			.select({ id: stores.id })
			.from(stores)
			.where(and(inArray(stores.customDomain, [domain, toggleWww(domain)]), ne(stores.id, store.id)))
			.limit(1);
		if (taken.length) {
			return fail(400, { error: 'That domain is already connected to another store. If it is yours, contact support.' });
		}

		const unchanged = store.customDomain === domain;
		if (!unchanged) {
			try {
				await updateStore({ id: store.id }, { customDomain: domain, customDomainVerifiedAt: null });
			} catch {
				return fail(400, { error: 'That domain is already connected to another store.' });
			}
			invalidateDomain(store.customDomain); // the old domain stops serving the store
		}
		return { action: 'save', ...(await checkAndMark(store.id, domain, ip, unchanged && !!store.customDomainVerifiedAt)) };
	},

	verify: async ({ locals }) => {
		const store = requireStore(locals);
		const ip = serverPublicIp();
		if (!ip) return fail(400, { error: 'Custom domains are not set up on this server yet.' });
		if (!store.customDomain) return fail(400, { error: 'Save a domain first.' });
		return { action: 'verify', ...(await checkAndMark(store.id, store.customDomain, ip, !!store.customDomainVerifiedAt)) };
	},

	remove: async ({ locals }) => {
		const store = requireStore(locals);
		await updateStore({ id: store.id }, { customDomain: null, customDomainVerifiedAt: null });
		invalidateDomain(store.customDomain);
		return { action: 'remove', removed: true };
	}
};
