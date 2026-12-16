import { auth } from '$lib/server/auth/auth';
import { db } from '$lib/server/db';
import { stores } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import type { Handle, ServerInit } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { setMediaBase } from '$lib/media';
import { mediaBaseUrl } from '$lib/server/storage/upload';
import { getStoreByDomain, getStoreBySubdomain } from '$lib/server/stores';
import { canonicalRedirect, isPlatformHost } from '$lib/customDomain';

// Stored upload paths resolve against this everywhere on the server (emails, SEO, manifest, …)
export const init: ServerInit = () => {
	setMediaBase(mediaBaseUrl());
};

// ── Auth hook ──────────────────────────────────────────────────────────────────
const authHook: Handle = async ({ event, resolve }) => {
	const sessionData = await auth.api.getSession({ headers: event.request.headers });

	event.locals.session = sessionData?.session ?? null;
	event.locals.user = sessionData?.user ?? null;

	// Handle auth API routes
	if (event.url.pathname.startsWith('/api/auth')) {
		return auth.handler(event.request);
	}

	return resolve(event);
};

/** Returns the store-slug segment when a pathname starts with /store/<slug>
 *  (path-based LAN access fallback), or null otherwise.
 *  Exported so the behaviour can be unit-tested without a live DB.
 */
export function extractPathSlug(pathname: string): string | null {
	const m = pathname.match(/^\/store\/([^/]+)/);
	return m ? m[1] : null;
}

// ── Multi-tenant hook: store subdomains, custom domains, /store/<slug> ───────────
export const subdomainHook: Handle = async ({ event, resolve }) => {
	const host = event.request.headers.get('host') ?? '';
	const rootDomain = import.meta.env.VITE_ROOT_DOMAIN ?? 'vendwiz.com';

	// Strip port for local dev (e.g. mystore.localhost:5173)
	const hostWithoutPort = host.split(':')[0].toLowerCase();

	// Default: not a storefront request
	event.locals.isStorefront = false;
	event.locals.store = null;

	if (hostWithoutPort.endsWith(`.${rootDomain}`) || hostWithoutPort.endsWith('.localhost')) {
		// Extract subdomain
		const subdomain = hostWithoutPort.split('.')[0];

		if (subdomain && subdomain !== 'www' && subdomain !== 'app') {
			const storeRow = await getStoreBySubdomain(subdomain);

			// A store with its own domain is served there only (local *.localhost dev excepted)
			if (storeRow && !hostWithoutPort.endsWith('.localhost')) {
				const to = canonicalRedirect(storeRow, { host: hostWithoutPort, method: event.request.method, url: event.url });
				if (to) return movedPermanently(to);
			}

			event.locals.subdomain = subdomain;
			// Convenience aliases used by storefront routes
			event.locals.store = storeRow ?? null;
			event.locals.isStorefront = !!storeRow;
		}
	} else if (!isPlatformHost(hostWithoutPort)) {
		// A merchant's own domain (mystore.com) pointed at this server; served only once verified
		const storeRow = await getStoreByDomain(hostWithoutPort);
		if (storeRow) {
			// www.mystore.com ⇄ mystore.com: only the form the merchant saved is served
			const to = canonicalRedirect(storeRow, { host: hostWithoutPort, method: event.request.method, url: event.url });
			if (to) return movedPermanently(to);

			event.locals.subdomain = storeRow.subdomain;
			event.locals.store = storeRow;
			event.locals.isStorefront = true;
		}
	}

	// Path-based fallback for /store/[slug] (e.g. LAN IP access). A testing address only: it is
	// kept out of search results, stores are indexed on their own domain.
	let testingPath = false;
	if (!event.locals.isStorefront) {
		const slug = extractPathSlug(event.url.pathname);
		if (slug) {
			const storeRow = await getStoreBySubdomain(slug);
			event.locals.subdomain = slug;
			event.locals.store = storeRow ?? null;
			event.locals.isStorefront = !!storeRow;
			testingPath = true;
		}
	}

	const response = await resolve(event);
	if (testingPath) {
		try {
			response.headers.set('X-Robots-Tag', 'noindex');
		} catch {
			// immutable headers (a proxied fetch response): nothing to tag
		}
	}
	return response;
};

function movedPermanently(location: string): Response {
	return new Response(null, { status: 301, headers: { location } });
}

// ── Admin store hook ───────────────────────────────────────────────────────────
// For requests that are NOT on a storefront subdomain but have an authenticated
// user, set locals.store to that user's own store so admin/API routes can use it.
const adminStoreHook: Handle = async ({ event, resolve }) => {
	if (!event.locals.isStorefront && event.locals.user && !event.locals.store) {
		const userStore = await db.query.stores.findFirst({
			where: eq(stores.ownerId, event.locals.user.id)
		});
		event.locals.store = userStore ?? null;
		event.locals.isStorefront = false;
	}
	return resolve(event);
};

export const handle = sequence(authHook, subdomainHook, adminStoreHook);
