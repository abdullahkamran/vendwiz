/**
 * SEO utility functions for the storefront.
 *
 * Provides canonical / OG / Twitter tag helpers, JSON-LD serialisers, and
 * a theme-color resolver — all in one place so per-page head tags stay DRY.
 */

import { THEME_HEX } from './theme/tokens';
import { MEDIA_PATH, mediaUrl } from './media';
import { verifiedDomain } from './customDomain';

// ─── URL helpers ─────────────────────────────────────────────────────────────

/** Build an absolute URL from an origin + a path. */
export function absUrl(origin: string, path: string): string {
	const p = path.startsWith('/') ? path : `/${path}`;
	return `${origin}${p}`;
}

/** Absolute URL for an image: a stored upload path, a site path, or an already-absolute link. */
export function absImage(origin: string, ref: string): string {
	const url = mediaUrl(ref);
	return /^https?:\/\//.test(url) ? url : absUrl(origin, url);
}

/** Strip HTML tags from a string for use in meta description content. */
export function stripHtml(html: string): string {
	return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

// ─── Canonical address ──────────────────────────────────────────────────────
//
// A store with a verified custom domain is indexed only there: its subdomain and the
// /store/<slug> testing path redirect to it or are noindexed (hooks.server.ts), and every
// canonical, og:url, JSON-LD and sitemap link names the custom domain, whichever host served the page.

/** The store fields that decide its canonical address. */
export interface CanonicalStore {
	customDomain?: string | null;
	customDomainVerifiedAt?: Date | string | null;
}

/** "/store/<slug>" at the start of a path: the testing address, never part of a canonical URL. */
const TEST_PATH_PREFIX = /^\/store\/[^/]+(?=\/|$)/;

/**
 * Absolute base that the store's page paths ("/products/x") hang off: https://<custom domain>
 * when it has one, else the requesting origin plus the /store/<slug> prefix when the page was
 * opened through the testing path.
 */
export function canonicalBase(url: URL, store: CanonicalStore): string {
	const domain = verifiedDomain(store);
	if (domain) return `https://${domain}`;
	return url.origin + (url.pathname.match(TEST_PATH_PREFIX)?.[0] ?? '');
}

/** The canonical absolute URL of the page at `url` (query string dropped). */
export function canonicalUrl(url: URL, store: CanonicalStore): string {
	if (!verifiedDomain(store)) return absUrl(url.origin, url.pathname);
	return absUrl(canonicalBase(url, store), url.pathname.replace(TEST_PATH_PREFIX, '') || '/');
}

// ─── Share images ───────────────────────────────────────────────────────────

/** Size of the share images that /og-image serves: the 1.91:1 card every link preview shows large. */
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

export interface OgImage {
	url: string;
	width?: number;
	height?: number;
	type?: string;
}

const IMAGE_TYPES: Record<string, string> = {
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	png: 'image/png',
	webp: 'image/webp',
	gif: 'image/gif'
};

/**
 * The og:image for an image reference. A stored upload goes through /og-image, which serves it
 * as a 1200×630 JPEG (WhatsApp and some other apps show WebP unreliably, and a known size lets
 * them show the big card on the first share). Other links are used as they are.
 */
export function ogImage(base: string, ref: string): OgImage {
	if (MEDIA_PATH.test(ref)) {
		return {
			url: `${base}/og-image/${ref}.jpg`,
			width: OG_IMAGE_WIDTH,
			height: OG_IMAGE_HEIGHT,
			type: 'image/jpeg'
		};
	}
	const ext = ref.split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? '';
	return { url: absImage(base, ref), type: IMAGE_TYPES[ext] };
}

// ─── buildSeo ────────────────────────────────────────────────────────────────

export interface SeoProps {
	url: URL;
	store: CanonicalStore & {
		name: string;
		description?: string | null;
		seoTitle?: string | null;
		seoDescription?: string | null;
		logoUrl?: string | null;
		faviconUrl?: string | null;
	};
	/** Overrides store.seoTitle / store.name for og:title and twitter:title. */
	title?: string | null;
	/** Overrides store.seoDescription / store.description for all description tags. */
	description?: string | null;
	/** Product or page image: a stored upload path or a link. Falls back to the store logo/favicon. */
	image?: string | null;
	/** Alt text for the share image. Defaults to the title. */
	imageAlt?: string | null;
	/** og:type value. Defaults to 'website'. */
	type?: string;
	/** Twitter card type. Defaults to 'summary'. */
	card?: 'summary' | 'summary_large_image';
}

export interface SeoTags {
	canonical: string;
	description: string;
	ogTitle: string;
	ogDescription: string;
	ogUrl: string;
	ogType: string;
	ogSiteName: string;
	/** null when the store has no image at all: better no image than a broken one. */
	ogImage: OgImage | null;
	ogImageAlt: string;
	twitterCard: 'summary' | 'summary_large_image';
	twitterTitle: string;
	twitterDescription: string;
}

/**
 * Build a flat SEO tag object from page-level props + store fallbacks.
 * All URL values are absolute and use the store's canonical address.
 */
export function buildSeo({
	url,
	store,
	title,
	description,
	image,
	imageAlt,
	type = 'website',
	card = 'summary'
}: SeoProps): SeoTags {
	const canonical = canonicalUrl(url, store);
	const resolvedTitle = title || store.seoTitle || store.name;

	const resolvedDesc =
		description || store.seoDescription || store.description || `Shop at ${store.name}`;

	// Image: passed value → store logo → store favicon → none
	const rawImage = image || store.logoUrl || store.faviconUrl;

	return {
		canonical,
		description: resolvedDesc,
		ogTitle: resolvedTitle,
		ogDescription: resolvedDesc,
		ogUrl: canonical,
		ogType: type,
		ogSiteName: store.name,
		ogImage: rawImage ? ogImage(canonicalBase(url, store), rawImage) : null,
		ogImageAlt: imageAlt || resolvedTitle,
		twitterCard: card,
		twitterTitle: resolvedTitle,
		twitterDescription: resolvedDesc
	};
}

// ─── JSON-LD ─────────────────────────────────────────────────────────────────

/**
 * Escape < to < so the JSON string can be safely embedded inside a
 * <script> tag without triggering an HTML parser's </script> recognition.
 */
function safeJson(obj: unknown): string {
	return JSON.stringify(obj).replace(/</g, '\\u003c');
}

/** Store fields used for Google's shipping and return-policy structured data. */
export interface CommerceStore {
	country?: string | null;
	returnDays?: number | null;
	shippingFee?: string | number | null;
	freeShippingThreshold?: string | number | null;
}

/**
 * MerchantReturnPolicy for the store, or null when it hasn't said where it ships or how returns work
 * (Google requires both a country and a policy category, so a guess would be worse than nothing).
 */
export function merchantReturnPolicy(store: CommerceStore, returnPolicyUrl?: string) {
	if (!store.country || store.returnDays === null || store.returnDays === undefined) return null;
	const days = store.returnDays;
	return {
		'@type': 'MerchantReturnPolicy',
		applicableCountry: store.country,
		...(days > 0
			? {
					returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
					merchantReturnDays: days,
					returnMethod: 'https://schema.org/ReturnByMail'
				}
			: { returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted' }),
		...(returnPolicyUrl && { merchantReturnLink: returnPolicyUrl })
	};
}

/**
 * OfferShippingDetails for one item at `price`: the flat fee, or free when the price alone reaches
 * the free-shipping threshold. Null when the store hasn't set the country it ships to.
 */
export function shippingDetails(store: CommerceStore, price: number, currency: string) {
	if (!store.country) return null;
	const fee = Number(store.shippingFee) || 0;
	const threshold =
		store.freeShippingThreshold === null || store.freeShippingThreshold === undefined || store.freeShippingThreshold === ''
			? null
			: Number(store.freeShippingThreshold);
	const rate = threshold !== null && price >= threshold ? 0 : fee;
	return {
		'@type': 'OfferShippingDetails',
		shippingRate: { '@type': 'MonetaryAmount', value: rate.toString(), currency },
		shippingDestination: { '@type': 'DefinedRegion', addressCountry: store.country }
	};
}

export interface ProductReviewLd {
	author: string;
	rating: number;
	body?: string | null;
	date?: Date | string | null;
}

export interface ProductJsonLdParams {
	/** Base the store's paths hang off: canonicalBase(). */
	origin: string;
	slug: string;
	title: string;
	description: string;
	/** Main image; `images` adds the rest of the gallery. */
	image: string;
	images?: string[];
	/** Price the customer pays now. */
	price: number;
	/** Price before a sale; shown to Google as the strikethrough price when above `price`. */
	regularPrice?: number | null;
	currency: string;
	inStock: boolean;
	brand?: string | null;
	sku?: string | null;
	/** Approved reviews, newest first. The rating summary is worked out from all of them. */
	reviews?: ProductReviewLd[];
	store?: CommerceStore;
	/** Link to the store's return policy page, when it has one. */
	returnPolicyUrl?: string;
}

/** Most reviews written out in full; the rating summary still counts all of them. */
const MAX_LD_REVIEWS = 5;

/** Build a JSON-LD Product block for the product detail page. */
export function productJsonLd({
	origin,
	slug,
	title,
	description,
	image,
	images = [],
	price,
	regularPrice,
	currency,
	inStock,
	brand,
	sku,
	reviews = [],
	store,
	returnPolicyUrl
}: ProductJsonLdParams): string {
	const url = absUrl(origin, `/products/${slug}`);
	const allImages = [...new Set([image, ...images].filter(Boolean))].map((ref) => absImage(origin, ref));
	const onSale = regularPrice !== null && regularPrice !== undefined && regularPrice > price;
	const shipping = store ? shippingDetails(store, price, currency) : null;
	const returns = store ? merchantReturnPolicy(store, returnPolicyUrl) : null;
	const ratings = reviews.filter((r) => r.rating >= 1 && r.rating <= 5);

	return safeJson({
		'@context': 'https://schema.org',
		'@type': 'Product',
		name: title,
		description,
		image: allImages.length === 1 ? allImages[0] : allImages,
		url,
		...(sku && { sku }),
		...(brand && { brand: { '@type': 'Brand', name: brand } }),
		offers: {
			'@type': 'Offer',
			url,
			price: price.toString(),
			priceCurrency: currency,
			...(onSale && {
				priceSpecification: {
					'@type': 'UnitPriceSpecification',
					priceType: 'https://schema.org/StrikethroughPrice',
					price: regularPrice!.toString(),
					priceCurrency: currency
				}
			}),
			availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
			itemCondition: 'https://schema.org/NewCondition',
			...(shipping && { shippingDetails: shipping }),
			...(returns && { hasMerchantReturnPolicy: returns })
		},
		...(ratings.length > 0 && {
			aggregateRating: {
				'@type': 'AggregateRating',
				ratingValue: (ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length).toFixed(1),
				reviewCount: ratings.length,
				bestRating: 5,
				worstRating: 1
			},
			review: ratings.slice(0, MAX_LD_REVIEWS).map((r) => ({
				'@type': 'Review',
				author: { '@type': 'Person', name: r.author },
				reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 },
				...(r.body && { reviewBody: r.body }),
				...(r.date && { datePublished: new Date(r.date).toISOString().slice(0, 10) })
			}))
		})
	});
}

/**
 * A product's brand and SKU, read from what the owner entered: an attribute named "Brand", and an
 * attribute named "SKU" (or "Item code", "Article no.") or else the SKU of its only variant.
 */
export function productIdentifiers(
	attributes: { name: string; value: string }[],
	variants: { sku?: string | null }[]
): { brand: string | null; sku: string | null } {
	const attr = (re: RegExp) => attributes.find((a) => re.test(a.name.trim()))?.value.trim() || null;
	const variantSkus = variants.map((v) => v.sku?.trim()).filter(Boolean) as string[];
	return {
		brand: attr(/^brand$/i),
		sku: attr(/^(sku|item code|article( no\.?| number)?)$/i) ?? (variantSkus.length === 1 ? variantSkus[0] : null)
	};
}

/** Build a JSON-LD BreadcrumbList from (name, absolute URL) pairs, first to last. */
export function breadcrumbJsonLd(items: { name: string; url: string }[]): string {
	return safeJson({
		'@context': 'https://schema.org',
		'@type': 'BreadcrumbList',
		itemListElement: items.map((item, i) => ({
			'@type': 'ListItem',
			position: i + 1,
			name: item.name,
			item: item.url
		}))
	});
}

/** The store's social profiles as links, from handles or links the owner entered. */
export function socialProfileUrls(store: {
	instagram?: string | null;
	facebook?: string | null;
	youtube?: string | null;
	tiktok?: string | null;
}): string[] {
	const profile = (base: string, value: string | null | undefined) => {
		const v = value?.trim();
		if (!v) return null;
		return /^https?:\/\//i.test(v) ? v : base + v.replace(/^@/, '').replace(/^\/+/, '');
	};
	return [
		profile('https://instagram.com/', store.instagram),
		profile('https://facebook.com/', store.facebook),
		profile('https://youtube.com/@', store.youtube),
		profile('https://tiktok.com/@', store.tiktok)
	].filter((u): u is string => !!u);
}

export interface StoreJsonLdParams {
	origin: string;
	store: CommerceStore & {
		name: string;
		description?: string | null;
		seoDescription?: string | null;
		logoUrl?: string | null;
		contactEmail?: string | null;
		contactPhone?: string | null;
		whatsapp?: string | null;
		instagram?: string | null;
		facebook?: string | null;
		youtube?: string | null;
		tiktok?: string | null;
	};
	returnPolicyUrl?: string;
}

/**
 * Home page JSON-LD: the store as an OnlineStore (logo, contact, social profiles, return policy)
 * and the WebSite it publishes, which gives Google the site name shown in results.
 */
export function storeJsonLd({ origin, store, returnPolicyUrl }: StoreJsonLdParams): string {
	const url = absUrl(origin, '/');
	const sameAs = socialProfileUrls(store);
	const description = store.seoDescription || store.description;
	const phone = store.contactPhone || store.whatsapp;
	const returns = merchantReturnPolicy(store, returnPolicyUrl);
	const orgId = `${url}#store`;
	return safeJson({
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'OnlineStore',
				'@id': orgId,
				name: store.name,
				url,
				...(description && { description }),
				...(store.logoUrl && { logo: absImage(origin, store.logoUrl), image: absImage(origin, store.logoUrl) }),
				...(store.contactEmail && { email: store.contactEmail }),
				...(phone && { telephone: phone }),
				...(sameAs.length > 0 && { sameAs }),
				...(returns && { hasMerchantReturnPolicy: returns })
			},
			{
				'@type': 'WebSite',
				name: store.name,
				url,
				publisher: { '@id': orgId }
			}
		]
	});
}

// ─── Search Console ──────────────────────────────────────────────────────────

/**
 * The Search Console token from what an owner pasted: the token itself or the whole
 * <meta name="google-site-verification" content="…"> tag. null when blank (remove it),
 * undefined when it isn't a token.
 */
export function parseSiteVerification(input: string): string | null | undefined {
	const value = input.trim();
	if (!value) return null;
	const token = value.match(/content\s*=\s*["']([^"']*)["']/i)?.[1]?.trim() ?? value;
	return /^[A-Za-z0-9_-]{10,100}$/.test(token) ? token : undefined;
}

// ─── Theme color ─────────────────────────────────────────────────────────────

/**
 * Return the primary-color hex string for <meta name="theme-color">.
 * For the 'custom' theme, reads customTheme.primaryColor when it passes
 * the CSS-color safety guard; otherwise falls back to the theme-HEX map.
 */
export function themeColorFor(store: { theme: string; customTheme?: unknown }): string {
	if (store.theme === 'custom' && store.customTheme && typeof store.customTheme === 'object') {
		const ct = store.customTheme as Record<string, string>;
		if (ct.primaryColor && isSafeCSSColor(ct.primaryColor)) {
			return ct.primaryColor;
		}
	}
	return THEME_HEX[store.theme] ?? THEME_HEX.basic;
}

/**
 * Strict allow-list guard for CSS color values (mirrors the one in +layout.svelte).
 * Accepted: #rgb / #rrggbb / #rgba / #rrggbbaa, rgb() / rgba(),
 *           hsl() / hsla(), or a plain alphabetic named color (e.g. "red").
 */
function isSafeCSSColor(value: string): boolean {
	if (!value || typeof value !== 'string') return false;
	return (
		/^#[0-9a-fA-F]{3,8}$/.test(value) ||
		/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/.test(
			value
		) ||
		/^hsla?\(\s*\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?%\s*,\s*\d+(?:\.\d+)?%(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/.test(
			value
		) ||
		/^[a-zA-Z]{2,30}$/.test(value)
	);
}
