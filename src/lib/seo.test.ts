import { describe, it, expect } from 'vitest';
import {
	absUrl,
	buildSeo,
	canonicalBase,
	canonicalUrl,
	ogImage,
	storeJsonLd,
	breadcrumbJsonLd,
	productIdentifiers,
	socialProfileUrls,
	shippingDetails,
	merchantReturnPolicy,
	parseSiteVerification,
	productJsonLd,
	themeColorFor,
	stripHtml
} from './seo';

// ─── absUrl ───────────────────────────────────────────────────────────────────

describe('absUrl', () => {
	it('prepends origin to a root-relative path', () => {
		expect(absUrl('http://store.localhost:5000', '/products')).toBe(
			'http://store.localhost:5000/products'
		);
	});

	it('adds a leading slash when the path has none', () => {
		expect(absUrl('http://store.localhost:5000', 'products')).toBe(
			'http://store.localhost:5000/products'
		);
	});

	it('passes through an already-absolute URL component correctly', () => {
		expect(absUrl('http://store.localhost:5000', '/')).toBe('http://store.localhost:5000/');
	});
});

// ─── stripHtml ────────────────────────────────────────────────────────────────

describe('stripHtml', () => {
	it('removes HTML tags and collapses whitespace', () => {
		expect(stripHtml('<p>Hello <strong>world</strong></p>')).toBe('Hello world');
	});

	it('returns plain strings unchanged (modulo whitespace trim)', () => {
		expect(stripHtml('No tags here')).toBe('No tags here');
	});
});

// ─── buildSeo ────────────────────────────────────────────────────────────────

const baseStore = {
	name: 'My Store',
	description: 'Store description',
	seoTitle: null,
	seoDescription: null,
	logoUrl: null,
	faviconUrl: null
};

const baseUrl = new URL('http://mystore.localhost:5000/');

describe('buildSeo', () => {
	it('builds an absolute canonical URL', () => {
		const tags = buildSeo({ url: baseUrl, store: baseStore });
		expect(tags.canonical).toBe('http://mystore.localhost:5000/');
	});

	it('falls back to store.description when no description is provided', () => {
		const tags = buildSeo({ url: baseUrl, store: baseStore });
		expect(tags.description).toBe('Store description');
	});

	it('prefers provided description over store fallbacks', () => {
		const tags = buildSeo({ url: baseUrl, store: baseStore, description: 'Custom desc' });
		expect(tags.description).toBe('Custom desc');
	});

	it('prefers store.seoDescription over store.description', () => {
		const store = { ...baseStore, seoDescription: 'SEO desc' };
		const tags = buildSeo({ url: baseUrl, store });
		expect(tags.description).toBe('SEO desc');
	});

	it('falls back to "Shop at {name}" when no description at all', () => {
		const store = { ...baseStore, description: null };
		const tags = buildSeo({ url: baseUrl, store });
		expect(tags.description).toBe('Shop at My Store');
	});

	it('absolutises a root-relative image path', () => {
		const tags = buildSeo({ url: baseUrl, store: baseStore, image: '/uploads/img.jpg' });
		expect(tags.ogImage?.url).toBe('http://mystore.localhost:5000/uploads/img.jpg');
	});

	it('passes through an already-absolute image URL unchanged', () => {
		const img = 'https://cdn.example.com/photo.jpg';
		const tags = buildSeo({ url: baseUrl, store: baseStore, image: img });
		expect(tags.ogImage?.url).toBe(img);
	});

	it('falls back to store.logoUrl for og:image', () => {
		const store = { ...baseStore, logoUrl: 'https://cdn.example.com/logo.png' };
		const tags = buildSeo({ url: baseUrl, store });
		expect(tags.ogImage?.url).toBe('https://cdn.example.com/logo.png');
	});

	it('falls back to store.faviconUrl when no logo', () => {
		const store = { ...baseStore, logoUrl: null, faviconUrl: 'https://cdn.example.com/fav.png' };
		const tags = buildSeo({ url: baseUrl, store });
		expect(tags.ogImage?.url).toBe('https://cdn.example.com/fav.png');
	});

	it('has no og:image when the store has no logo or favicon', () => {
		const tags = buildSeo({ url: baseUrl, store: baseStore });
		expect(tags.ogImage).toBeNull();
	});

	it('sends a stored upload through /og-image as a 1200x630 JPEG', () => {
		const tags = buildSeo({ url: baseUrl, store: baseStore, image: 'st1/products/abc.webp' });
		expect(tags.ogImage).toEqual({
			url: 'http://mystore.localhost:5000/og-image/st1/products/abc.webp.jpg',
			width: 1200,
			height: 630,
			type: 'image/jpeg'
		});
	});

	it('uses the title as image alt unless one is given', () => {
		expect(buildSeo({ url: baseUrl, store: baseStore }).ogImageAlt).toBe('My Store');
		expect(buildSeo({ url: baseUrl, store: baseStore, imageAlt: 'Red bag' }).ogImageAlt).toBe('Red bag');
	});

	it('points canonical, og:url and og:image at the verified custom domain', () => {
		const store = { ...baseStore, customDomain: 'mystore.com', customDomainVerifiedAt: new Date(), logoUrl: 'st1/branding/logo.webp' };
		const url = new URL('https://mystore.vendwiz.com/products/foo?ref=wa');
		const tags = buildSeo({ url, store });
		expect(tags.canonical).toBe('https://mystore.com/products/foo');
		expect(tags.ogUrl).toBe('https://mystore.com/products/foo');
		expect(tags.ogImage?.url).toBe('https://mystore.com/og-image/st1/branding/logo.webp.jpg');
	});

	it('sets twitter:card to summary_large_image when requested', () => {
		const tags = buildSeo({ url: baseUrl, store: baseStore, card: 'summary_large_image' });
		expect(tags.twitterCard).toBe('summary_large_image');
	});

	it('defaults twitter:card to summary', () => {
		const tags = buildSeo({ url: baseUrl, store: baseStore });
		expect(tags.twitterCard).toBe('summary');
	});

	it('sets og:type to the provided value', () => {
		const tags = buildSeo({ url: baseUrl, store: baseStore, type: 'product' });
		expect(tags.ogType).toBe('product');
	});

	it('sets og:site_name to store.name', () => {
		const tags = buildSeo({ url: baseUrl, store: baseStore });
		expect(tags.ogSiteName).toBe('My Store');
	});

	it('mirrors canonical as og:url', () => {
		const url = new URL('http://mystore.localhost:5000/products/foo');
		const tags = buildSeo({ url, store: baseStore });
		expect(tags.ogUrl).toBe(tags.canonical);
		expect(tags.ogUrl).toBe('http://mystore.localhost:5000/products/foo');
	});
});

// ─── canonical address ───────────────────────────────────────────────────────

describe('canonicalUrl / canonicalBase', () => {
	const withDomain = { customDomain: 'mystore.com', customDomainVerifiedAt: '2026-01-01' };

	it('uses the requesting origin when the store has no custom domain', () => {
		const url = new URL('https://shop.vendwiz.com/products/a?x=1');
		expect(canonicalUrl(url, {})).toBe('https://shop.vendwiz.com/products/a');
		expect(canonicalBase(url, {})).toBe('https://shop.vendwiz.com');
	});

	it('ignores an unverified custom domain', () => {
		const url = new URL('https://shop.vendwiz.com/');
		expect(canonicalUrl(url, { customDomain: 'mystore.com', customDomainVerifiedAt: null })).toBe('https://shop.vendwiz.com/');
	});

	it('uses the custom domain from any host, including www and the subdomain', () => {
		expect(canonicalUrl(new URL('https://www.mystore.com/about'), withDomain)).toBe('https://mystore.com/about');
		expect(canonicalUrl(new URL('https://shop.vendwiz.com/about'), withDomain)).toBe('https://mystore.com/about');
	});

	it('drops the /store/<slug> testing prefix when there is a custom domain', () => {
		expect(canonicalUrl(new URL('https://vendwiz.com/store/shop/products/a'), withDomain)).toBe('https://mystore.com/products/a');
		expect(canonicalUrl(new URL('https://vendwiz.com/store/shop'), withDomain)).toBe('https://mystore.com/');
	});

	it('keeps the /store/<slug> prefix in the base without a custom domain', () => {
		expect(canonicalBase(new URL('https://vendwiz.com/store/shop/products/a'), {})).toBe('https://vendwiz.com/store/shop');
	});
});

describe('ogImage', () => {
	it('passes other links through with a type guessed from the extension', () => {
		expect(ogImage('https://mystore.com', 'https://img.youtube.com/vi/x/hqdefault.jpg')).toEqual({
			url: 'https://img.youtube.com/vi/x/hqdefault.jpg',
			type: 'image/jpeg'
		});
	});
});

// ─── storeJsonLd ──────────────────────────────────────────────────────────────

describe('storeJsonLd', () => {
	const store = {
		name: 'My Store',
		description: 'Lawn suits',
		logoUrl: 'st1/branding/logo.webp',
		contactEmail: 'hi@mystore.com',
		whatsapp: '+923001234567',
		instagram: '@mystore',
		facebook: 'https://facebook.com/mystore'
	};

	it('describes the store and its website in one graph', () => {
		const json = JSON.parse(storeJsonLd({ origin: 'https://mystore.com', store }));
		const [org, site] = json['@graph'];
		expect(org['@type']).toBe('OnlineStore');
		expect(org.name).toBe('My Store');
		expect(org.url).toBe('https://mystore.com/');
		expect(org.logo).toMatch(/\/st1\/branding\/logo\.webp$/);
		expect(org.email).toBe('hi@mystore.com');
		expect(org.telephone).toBe('+923001234567');
		expect(org.sameAs).toEqual(['https://instagram.com/mystore', 'https://facebook.com/mystore']);
		expect(org.hasMerchantReturnPolicy).toBeUndefined();
		expect(site['@type']).toBe('WebSite');
		expect(site.publisher['@id']).toBe(org['@id']);
	});

	it('adds the return policy once country and return window are set', () => {
		const json = JSON.parse(
			storeJsonLd({ origin: 'https://mystore.com', store: { ...store, country: 'PK', returnDays: 7 }, returnPolicyUrl: 'https://mystore.com/policies/return' })
		);
		expect(json['@graph'][0].hasMerchantReturnPolicy).toMatchObject({
			applicableCountry: 'PK',
			merchantReturnDays: 7,
			merchantReturnLink: 'https://mystore.com/policies/return'
		});
	});

	it('escapes < to prevent script injection', () => {
		const json = storeJsonLd({ origin: 'http://x.localhost', store: { name: '<script>' } });
		expect(json).not.toContain('<script>');
		expect(json).toContain('\\u003cscript>');
	});
});

describe('breadcrumbJsonLd', () => {
	it('numbers the items from 1', () => {
		const json = JSON.parse(
			breadcrumbJsonLd([
				{ name: 'Home', url: 'https://mystore.com/' },
				{ name: 'Lawn', url: 'https://mystore.com/categories/lawn' }
			])
		);
		expect(json['@type']).toBe('BreadcrumbList');
		expect(json.itemListElement[1]).toEqual({ '@type': 'ListItem', position: 2, name: 'Lawn', item: 'https://mystore.com/categories/lawn' });
	});
});

describe('socialProfileUrls', () => {
	it('turns handles into profile links and keeps links as they are', () => {
		expect(socialProfileUrls({ instagram: '@shop', youtube: 'shopchannel', tiktok: '@shop', facebook: null })).toEqual([
			'https://instagram.com/shop',
			'https://youtube.com/@shopchannel',
			'https://tiktok.com/@shop'
		]);
	});
});

describe('shippingDetails / merchantReturnPolicy', () => {
	it('are left out without a country', () => {
		expect(shippingDetails({ shippingFee: '200' }, 1000, 'PKR')).toBeNull();
		expect(merchantReturnPolicy({ returnDays: 7 })).toBeNull();
	});

	it('charge the flat fee below the free-shipping threshold and nothing from it', () => {
		const store = { country: 'PK', shippingFee: '250.00', freeShippingThreshold: '3000.00' };
		expect(shippingDetails(store, 2999, 'PKR')!.shippingRate.value).toBe('250');
		expect(shippingDetails(store, 3000, 'PKR')!.shippingRate.value).toBe('0');
		expect(shippingDetails({ country: 'PK', shippingFee: '250', freeShippingThreshold: null }, 99999, 'PKR')!.shippingRate.value).toBe('250');
	});

	it('maps 0 days to no returns and leaves an unstated window out', () => {
		expect(merchantReturnPolicy({ country: 'PK', returnDays: 0 })!.returnPolicyCategory).toBe('https://schema.org/MerchantReturnNotPermitted');
		expect(merchantReturnPolicy({ country: 'PK', returnDays: null })).toBeNull();
	});
});

describe('productIdentifiers', () => {
	it('reads brand and SKU from attributes', () => {
		expect(productIdentifiers([{ name: 'Brand', value: 'Gul Ahmed' }, { name: 'SKU', value: 'GA-12' }], [])).toEqual({ brand: 'Gul Ahmed', sku: 'GA-12' });
	});

	it("falls back to the only variant's SKU, not one of several", () => {
		expect(productIdentifiers([], [{ sku: 'V1' }]).sku).toBe('V1');
		expect(productIdentifiers([], [{ sku: 'V1' }, { sku: 'V2' }]).sku).toBeNull();
	});
});

describe('parseSiteVerification', () => {
	const token = 'abcDEF123_-xyz456789';
	it('accepts the bare token or the whole meta tag', () => {
		expect(parseSiteVerification(token)).toBe(token);
		expect(parseSiteVerification(`<meta name="google-site-verification" content="${token}" />`)).toBe(token);
	});
	it('treats blank as remove and rejects anything else', () => {
		expect(parseSiteVerification('  ')).toBeNull();
		expect(parseSiteVerification('<script>alert(1)</script>')).toBeUndefined();
		expect(parseSiteVerification('short')).toBeUndefined();
	});
});

// ─── productJsonLd ────────────────────────────────────────────────────────────

describe('productJsonLd', () => {
	const params = {
		origin: 'http://mystore.localhost:5000',
		slug: 'blue-shirt',
		title: 'Blue Shirt',
		description: 'A nice shirt',
		image: 'https://cdn.example.com/shirt.jpg',
		price: 1500,
		currency: 'PKR',
		inStock: true
	};

	it('returns valid JSON with @type Product', () => {
		const json = JSON.parse(productJsonLd(params));
		expect(json['@type']).toBe('Product');
	});

	it('includes name, description, image', () => {
		const json = JSON.parse(productJsonLd(params));
		expect(json.name).toBe('Blue Shirt');
		expect(json.description).toBe('A nice shirt');
		expect(json.image).toBe('https://cdn.example.com/shirt.jpg');
	});

	it('includes offers.price, offers.priceCurrency, offers.availability', () => {
		const json = JSON.parse(productJsonLd(params));
		expect(json.offers.price).toBe('1500');
		expect(json.offers.priceCurrency).toBe('PKR');
		expect(json.offers.availability).toBe('https://schema.org/InStock');
	});

	it('maps inStock=false to OutOfStock', () => {
		const json = JSON.parse(productJsonLd({ ...params, inStock: false }));
		expect(json.offers.availability).toBe('https://schema.org/OutOfStock');
	});

	it('absolutises a root-relative image in the ld+json block', () => {
		const json = JSON.parse(
			productJsonLd({ ...params, image: '/uploads/shirt.jpg' })
		);
		expect(json.image).toBe('http://mystore.localhost:5000/uploads/shirt.jpg');
	});
});

// ─── themeColorFor ────────────────────────────────────────────────────────────

describe('themeColorFor', () => {
	it('returns the correct hex for basic theme', () => {
		expect(themeColorFor({ theme: 'basic' })).toBe('#0d6efd');
	});

	it('returns the correct hex for bold theme', () => {
		expect(themeColorFor({ theme: 'bold' })).toBe('#f97316');
	});

	it('returns custom primaryColor for custom theme when valid', () => {
		expect(themeColorFor({ theme: 'custom', customTheme: { primaryColor: '#aabbcc' } })).toBe(
			'#aabbcc'
		);
	});

	it('falls back to basic hex for custom theme with unsafe primaryColor', () => {
		expect(
			themeColorFor({ theme: 'custom', customTheme: { primaryColor: 'javascript:alert(1)' } })
		).toBe('#0d6efd');
	});

	it('falls back to basic hex for unknown themes', () => {
		expect(themeColorFor({ theme: 'unknown_theme' })).toBe('#0d6efd');
	});
});

describe('productJsonLd: rich details', () => {
	const params = {
		origin: 'https://mystore.com',
		slug: 'lawn-suit',
		title: 'Lawn Suit',
		description: 'Three piece',
		image: 'https://cdn.example.com/a.jpg',
		images: ['https://cdn.example.com/a.jpg', 'https://cdn.example.com/b.jpg'],
		price: 4000,
		regularPrice: 5000,
		currency: 'PKR',
		inStock: true,
		brand: 'Gul Ahmed',
		sku: 'GA-12',
		reviews: [
			{ author: 'Ayesha', rating: 5, body: 'Great', date: '2026-11-02T10:00:00Z' },
			{ author: 'Bilal', rating: 4, body: null, date: null }
		],
		store: { country: 'PK', returnDays: 7, shippingFee: '200', freeShippingThreshold: '3000' }
	};

	it('lists every image once, brand and SKU', () => {
		const json = JSON.parse(productJsonLd(params));
		expect(json.image).toEqual(['https://cdn.example.com/a.jpg', 'https://cdn.example.com/b.jpg']);
		expect(json.brand).toEqual({ '@type': 'Brand', name: 'Gul Ahmed' });
		expect(json.sku).toBe('GA-12');
	});

	it('shows the pre-sale price as the strikethrough price', () => {
		const offer = JSON.parse(productJsonLd(params)).offers;
		expect(offer.price).toBe('4000');
		expect(offer.priceSpecification).toMatchObject({ priceType: 'https://schema.org/StrikethroughPrice', price: '5000' });
		expect(JSON.parse(productJsonLd({ ...params, regularPrice: 4000 })).offers.priceSpecification).toBeUndefined();
	});

	it('summarises and lists approved reviews', () => {
		const json = JSON.parse(productJsonLd(params));
		expect(json.aggregateRating).toMatchObject({ ratingValue: '4.5', reviewCount: 2 });
		expect(json.review[0]).toMatchObject({ author: { name: 'Ayesha' }, reviewRating: { ratingValue: 5 }, reviewBody: 'Great', datePublished: '2026-11-02' });
		expect(json.review[1].reviewBody).toBeUndefined();
	});

	it('has no rating without reviews', () => {
		const json = JSON.parse(productJsonLd({ ...params, reviews: [] }));
		expect(json.aggregateRating).toBeUndefined();
		expect(json.review).toBeUndefined();
	});

	it('adds shipping (free above the threshold) and the return policy', () => {
		const offer = JSON.parse(productJsonLd(params)).offers;
		expect(offer.shippingDetails.shippingRate).toEqual({ '@type': 'MonetaryAmount', value: '0', currency: 'PKR' });
		expect(offer.shippingDetails.shippingDestination.addressCountry).toBe('PK');
		expect(offer.hasMerchantReturnPolicy.merchantReturnDays).toBe(7);
	});
});
