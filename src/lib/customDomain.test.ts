import { describe, expect, it } from 'vitest';
import { canonicalRedirect, isPlatformHost, normalizeDomain, toggleWww, verifiedDomain } from './customDomain';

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

describe('canonicalRedirect', () => {
	const store = { customDomain: 'mystore.com', customDomainVerifiedAt: new Date() };
	const req = (host: string, path = '/', method = 'GET') => ({ host, method, url: new URL(`https://${host}${path}`) });

	it('leaves the saved domain alone', () => {
		expect(canonicalRedirect(store, req('mystore.com', '/products/a'))).toBeNull();
	});

	it('sends the www twin and the subdomain to the saved domain, keeping path and query', () => {
		expect(canonicalRedirect(store, req('www.mystore.com', '/products/a?v=1'))).toBe('https://mystore.com/products/a?v=1');
		expect(canonicalRedirect(store, req('shop.vendwiz.com', '/'))).toBe('https://mystore.com/');
	});

	it('works the other way round when the saved domain is the www form', () => {
		const www = { ...store, customDomain: 'www.mystore.com' };
		expect(canonicalRedirect(www, req('mystore.com', '/about'))).toBe('https://www.mystore.com/about');
	});

	it('does nothing without a verified domain', () => {
		expect(canonicalRedirect({ customDomain: 'mystore.com', customDomainVerifiedAt: null }, req('shop.vendwiz.com'))).toBeNull();
		expect(canonicalRedirect({}, req('shop.vendwiz.com'))).toBeNull();
	});

	it('only moves page GETs', () => {
		expect(canonicalRedirect(store, req('shop.vendwiz.com', '/checkout', 'POST'))).toBeNull();
		expect(canonicalRedirect(store, req('shop.vendwiz.com', '/', 'HEAD'))).toBe('https://mystore.com/');
		for (const path of ['/api/storefront/cart', '/_app/immutable/x.js', '/.well-known/assetlinks.json', '/manifest.json', '/manifest-icon/192', '/pwa/sw.js', '/uploads/a/products/b.webp', '/products/__data.json']) {
			expect(canonicalRedirect(store, req('shop.vendwiz.com', path))).toBeNull();
		}
	});
});
