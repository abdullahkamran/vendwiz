import type { RequestHandler } from '@sveltejs/kit';
import { getStoreByDomain } from '$lib/server/stores';

// Caddy's on-demand TLS "ask" endpoint (deploy/caddy/vendwiz.caddy). Before getting a certificate
// for a hostname it hasn't seen, Caddy calls GET /api/domain-check?domain=<host> and only goes
// ahead on a 200. Answering 200 only for verified custom domains stops anyone who points a domain
// (or sends a random hostname) at the server from using up Let's Encrypt rate limits.
// The answer is public anyway (the domain either serves a store or it doesn't), so no auth.
export const GET: RequestHandler = async ({ url }) => {
	const domain = url.searchParams.get('domain')?.trim().toLowerCase() ?? '';
	const store = domain ? await getStoreByDomain(domain) : null;
	return new Response(store ? 'ok' : 'unknown domain', {
		status: store ? 200 : 404,
		headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }
	});
};
