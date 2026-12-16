import type { RequestHandler } from '@sveltejs/kit';
import { error } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { categories, products } from '$lib/server/db/schema';
import { eq, and } from 'drizzle-orm';
import { absImage, canonicalBase } from '$lib/seo';
import { storeHasReels } from '$lib/server/productReels';
import { storeContentPages } from '$lib/server/storePolicies';

/** Escape the five XML-special characters so values are safe inside element text. */
function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Most images listed per product (Google reads up to 1,000; a few main ones are what matter). */
const MAX_IMAGES = 5;

export const GET: RequestHandler = async ({ locals, url }) => {
  if (!locals.isStorefront || !locals.store) {
    throw error(404, 'Not found');
  }

  const storeId = locals.store.id;
  // The store's canonical address (its custom domain when it has one). Escaped where used because
  // without one it comes from the Host header.
  const base = canonicalBase(url, locals.store);
  const loc = (path: string) => escapeXml(`${base}${path}`);

  const [publishedProducts, storeCategories, hasReels, { policies, hasAbout }] = await Promise.all([
    db
      .select({ slug: products.slug, updatedAt: products.updatedAt, images: products.images })
      .from(products)
      .where(and(eq(products.storeId, storeId), eq(products.isPublished, true), eq(products.isDefault, false))),
    db
      .select({ slug: categories.slug })
      .from(categories)
      .where(and(eq(categories.storeId, storeId), eq(categories.isDefault, false))),
    storeHasReels(storeId),
    storeContentPages(storeId)
  ]);

  const staticPaths = [
    '/',
    '/products',
    ...(hasReels ? ['/reels'] : []),
    ...(hasAbout ? ['/about'] : []),
    '/contact',
    ...policies.map((slug) => `/policies/${slug}`)
  ];
  const staticUrls = staticPaths.map((path) => `  <url><loc>${loc(path)}</loc></url>`);

  const categoryUrls = [...new Set(storeCategories.map((c) => c.slug))].map(
    (slug) => `  <url><loc>${loc(`/categories/${encodeURIComponent(slug)}`)}</loc></url>`
  );

  const productUrls = publishedProducts.map((p) => {
    const lastmod = p.updatedAt ? `<lastmod>${p.updatedAt.toISOString().split('T')[0]}</lastmod>` : '';
    const images = ((p.images as { url: string; order: number }[] | null) ?? [])
      .filter((i) => i?.url)
      .sort((a, b) => a.order - b.order)
      .slice(0, MAX_IMAGES)
      .map((i) => `<image:image><image:loc>${escapeXml(absImage(new URL(base).origin, i.url))}</image:loc></image:image>`)
      .join('');
    // Escape p.slug to prevent XML injection from attacker-controlled slug values.
    return `  <url><loc>${loc(`/products/${p.slug}`)}</loc>${lastmod}${images}</url>`;
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...staticUrls,
    ...categoryUrls,
    ...productUrls,
    '</urlset>'
  ].join('\n');

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'max-age=3600'
    }
  });
};
