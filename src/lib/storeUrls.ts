/**
 * How public storefront addresses are built. Compiled into the build from VITE_STORE_URLS:
 *
 *   subdomain (default)  <slug>.<VITE_ROOT_DOMAIN>    needs wildcard DNS and a wildcard HTTPS cert
 *   path                 <app origin>/store/<slug>    one hostname, no wildcard needed
 *
 * This only changes the addresses the app shows and links to. Incoming requests are routed the
 * same way in both modes (hooks.server.ts handles subdomains and the /store/<slug> path), so
 * switching back to subdomains later is just removing VITE_STORE_URLS and rebuilding.
 */
export const storeUrlsByPath = import.meta.env.VITE_STORE_URLS === 'path';

export const rootDomain: string = import.meta.env.VITE_ROOT_DOMAIN ?? 'vendwiz.com';

/** The store's address without protocol, for display ("mystore.vendwiz.com" or "vendwiz.com/store/mystore"). */
export function storeAddress(slug: string): string {
	return storeUrlsByPath ? `${rootDomain}/store/${slug}` : `${slug}.${rootDomain}`;
}
