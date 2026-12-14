import { describe, expect, it } from 'vitest';
import { isPlatformHost, normalizeDomain, toggleWww, verifiedDomain } from './customDomain';

const ROOT = 'vendwiz.com';
const APP = 'vendwiz.11devs.com';

describe('isPlatformHost', () => {
	it.each(['vendwiz.com', 'www.vendwiz.com', 'shop.vendwiz.com', 'vendwiz.11devs.com', 'localhost', 'a.localhost', '127.0.0.1', '2.31.223.132', 'devbox'])(
		'%s is ours',
		(host) => expect(isPlatformHost(host, ROOT, APP)).toBe(true)
	);
	it.each(['mystore.com', 'www.mystore.com', 'shop.mystore.co.uk', 'notvendwiz.com'])('%s is a custom domain', (host) =>
		expect(isPlatformHost(host, ROOT, APP)).toBe(false)
	);
});

describe('normalizeDomain', () => {
	it.each([
		['mystore.com', 'mystore.com'],
		['  MyStore.COM ', 'mystore.com'],
		['https://www.mystore.com/shop?x=1', 'www.mystore.com'],
		['mystore.com:443', 'mystore.com'],
		['mystore.com.', 'mystore.com'],
		['shop.my-store.co.uk', 'shop.my-store.co.uk']
	])('%s → %s', (input, domain) => expect(normalizeDomain(input, ROOT, APP)).toEqual({ domain }));

	it.each(['', 'mystore', 'my store.com', '-bad.com', 'mystore.c', '1.2.3.4', 'shop.vendwiz.com', 'vendwiz.11devs.com', 'x.localhost'])(
		'rejects %j',
		(input) => expect(normalizeDomain(input, ROOT, APP)).toHaveProperty('error')
	);
});

describe('toggleWww / verifiedDomain', () => {
	it('toggles www', () => {
		expect(toggleWww('mystore.com')).toBe('www.mystore.com');
		expect(toggleWww('www.mystore.com')).toBe('mystore.com');
	});
	it('only returns a verified domain', () => {
		expect(verifiedDomain({ customDomain: 'a.com', customDomainVerifiedAt: null })).toBeNull();
		expect(verifiedDomain({ customDomain: 'a.com', customDomainVerifiedAt: new Date() })).toBe('a.com');
		expect(verifiedDomain({ customDomain: null, customDomainVerifiedAt: new Date() })).toBeNull();
	});
});
