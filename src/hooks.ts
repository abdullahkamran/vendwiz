import type { Reroute } from '@sveltejs/kit';
import { isPlatformHost } from '$lib/customDomain';

// Sub-paths under /store/<slug>/ that must never be rerouted.
// Rerouting /store/<victim>/admin/... would route the request to the real
// admin handler while subdomainHook injects victim's store into locals —
// a cross-tenant IDOR.  Only block admin surfaces; storefront API paths
// (/api/storefront/*) are intentionally rerouted so the server hook can
// resolve locals.store from the slug in the original URL.
const STOREFRONT_BLOCKED_PREFIXES = ['/admin', '/api/admin'];

/** True when the host is a store subdomain (mystore.vendwiz.com, mystore.localhost) or a
 *  merchant's custom domain (any host the platform doesn't own, e.g. mystore.com).
 *  Mirrors the check in subdomainHook (hooks.server.ts). */
export function isStoreHost(hostname: string): boolean {
	const rootDomain = import.meta.env.VITE_ROOT_DOMAIN ?? 'vendwiz.com';
	const host = hostname.toLowerCase();
	if (!isPlatformHost(host)) return true;
	if (!host.endsWith(`.${rootDomain}`) && !host.endsWith('.localhost')) return false;
	const sub = host.split('.')[0];
	return !!sub && sub !== 'www' && sub !== 'app';
}

export const reroute: Reroute = ({ url }) => {
	// The platform's own home page (vendwiz.com/, an IP, localhost) is the marketing
	// landing page. Store subdomains and custom domains keep "/" for their storefront home.
	if (url.pathname === '/' && !isStoreHost(url.hostname)) return '/welcome';

	const match = url.pathname.match(/^\/store\/([^/]+)(\/.*)?$/);
	if (!match) return;

	const subPath = match[2] || '/';

	// Never reroute admin or API paths through the /store/<slug> prefix.
	if (STOREFRONT_BLOCKED_PREFIXES.some((p) => subPath === p || subPath.startsWith(p + '/'))) {
		return;
	}

	return subPath;
};
