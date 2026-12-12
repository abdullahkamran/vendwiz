import { Resolver } from 'node:dns/promises';
import { env } from '$env/dynamic/private';

/**
 * The server's public IPv4 address that merchants point their domain's A records at, from
 * SERVER_PUBLIC_IP in .env. Shown on the admin Domain page and checked by verifyDomainDns().
 * Null when unset: custom domains are then switched off in the admin.
 */
export function serverPublicIp(): string | null {
	const ip = env.SERVER_PUBLIC_IP?.trim();
	return ip && /^\d{1,3}(\.\d{1,3}){3}$/.test(ip) ? ip : null;
}

export type DnsCheck = { ok: boolean; addresses: string[]; error?: string };

/**
 * Looks up the domain's IPv4 addresses on public resolvers (not the server's own cache, which can
 * hold old answers) and checks they include `expectedIp`. CNAMEs are followed by the lookup.
 */
export async function verifyDomainDns(domain: string, expectedIp: string): Promise<DnsCheck> {
	const resolver = new Resolver({ timeout: 4000, tries: 2 });
	resolver.setServers(['1.1.1.1', '8.8.8.8']);
	try {
		const addresses = await resolver.resolve4(domain);
		return { ok: addresses.includes(expectedIp), addresses };
	} catch (e) {
		const code = (e as { code?: string }).code;
		const error =
			code === 'ENOTFOUND' || code === 'ENODATA'
				? 'No A record found yet'
				: code === 'ETIMEOUT'
					? 'The DNS lookup timed out, try again'
					: 'The DNS lookup failed, try again';
		return { ok: false, addresses: [], error };
	}
}
