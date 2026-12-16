/**
 * Custom domains: a merchant points their own domain (mystore.com) at the server's IP with an A
 * record, saves it under Admin → Settings → Domain and presses Verify. After that the domain
 * serves their storefront, alongside <slug>.<root domain> and /store/<slug> (no redirect between them).
 *
 * Pure helpers shared by the server hook, the reroute hook and the admin page. The DNS check is in
 * $lib/server/customDomain.ts. See docs/CUSTOM_DOMAINS.md for setup and the known risks.
 */
import { PUBLIC_APP_URL } from '$env/static/public';

export const rootDomain: string = (import.meta.env.VITE_ROOT_DOMAIN ?? 'vendwiz.com').toLowerCase();

function appHostname(): string {
	try {
		return new URL(PUBLIC_APP_URL).hostname.toLowerCase();
	} catch {
		return '';
	}
}

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/**
 * True for hostnames the platform itself owns: the root domain and its subdomains, the app's own
 * host (PUBLIC_APP_URL), localhost and bare IPs. Every other hostname that reaches the server can
 * only be a merchant's custom domain.
 */
export function isPlatformHost(hostname: string, root = rootDomain, appHost = appHostname()): boolean {
	const host = hostname.toLowerCase().replace(/\.$/, '');
	if (!host.includes('.')) return true; // localhost, bare machine names
	if (IPV4.test(host) || host.includes(':') || host.startsWith('[')) return true;
	if (host === 'localhost' || host.endsWith('.localhost')) return true;
	if (host === root || host.endsWith(`.${root}`)) return true;
	if (appHost && (host === appHost || host.endsWith(`.${appHost}`))) return true;
	return false;
}

/** mystore.com ⇄ www.mystore.com. A verified domain serves both forms. */
export function toggleWww(host: string): string {
	return host.startsWith('www.') ? host.slice(4) : `www.${host}`;
}

const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

/**
 * Turns what a merchant typed ("https://www.MyStore.com/shop", "mystore.com.") into a bare
 * lowercase hostname, or returns an error message. Protocol, path, port and a trailing dot are dropped.
 */
export function normalizeDomain(
	input: string,
	root = rootDomain,
	appHost = appHostname()
): { domain: string } | { error: string } {
	let host = input.trim().toLowerCase();
	host = host.replace(/^[a-z]+:\/\//, ''); // protocol
	host = host.split(/[/?#]/)[0]; // path, query, hash
	host = host.replace(/:\d+$/, ''); // port
	host = host.replace(/\.$/, ''); // trailing dot

	if (!host) return { error: 'Enter a domain, e.g. mystore.com' };
	if (host.length > 253) return { error: 'That domain is too long' };
	if (/[^a-z0-9.-]/.test(host)) {
		return { error: 'A domain can only contain letters, numbers, dots and hyphens, e.g. mystore.com' };
	}
	const labels = host.split('.');
	if (labels.length < 2 || !labels.every((l) => LABEL.test(l)) || !/^[a-z]{2,63}$/.test(labels.at(-1)!)) {
		return { error: 'Enter a full domain such as mystore.com' };
	}
	if (isPlatformHost(host, root, appHost)) {
		return { error: 'That address belongs to VendWiz. Enter a domain you bought, e.g. mystore.com' };
	}
	return { domain: host };
}

/** A store's own domain when it is verified, else null. */
export function verifiedDomain(store: {
	customDomain?: string | null;
	customDomainVerifiedAt?: Date | string | null;
}): string | null {
	return store.customDomain && store.customDomainVerifiedAt ? store.customDomain : null;
}

// Paths never redirected to the custom domain: API calls, built assets, the Android app's asset
// links, the PWA manifest/icons/worker and uploads keep working on every address the store has.
const NOT_REDIRECTED = /^\/(?:api|_app|\.well-known|manifest\.json|manifest-icon|pwa|uploads)(?:\/|$)/;

/**
 * Where a storefront request should be sent with a 301 so the store has a single address, or null
 * to serve it here. A store with a verified custom domain is served only on that domain exactly as
 * saved: its other spelling (www. or bare) and its <slug>.<root domain> subdomain redirect to it.
 * Only page GETs move; see NOT_REDIRECTED. The /store/<slug> testing path is never redirected.
 */
export function canonicalRedirect(
	store: { customDomain?: string | null; customDomainVerifiedAt?: Date | string | null },
	request: { host: string; method: string; url: URL }
): string | null {
	const domain = verifiedDomain(store);
	if (!domain || request.host === domain) return null;
	if (request.method !== 'GET' && request.method !== 'HEAD') return null;
	const { pathname, search } = request.url;
	if (NOT_REDIRECTED.test(pathname) || pathname.endsWith('/__data.json')) return null;
	return `https://${domain}${pathname}${search}`;
}
