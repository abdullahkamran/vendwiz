import type { RequestHandler } from '@sveltejs/kit';
import { canonicalBase } from '$lib/seo';

export const GET: RequestHandler = async ({ url, locals }) => {
  // A store's sitemap is listed under its canonical address (its custom domain when it has one)
  const base = locals?.isStorefront && locals.store ? canonicalBase(url, locals.store) : `https://${url.host}`;
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /cart',
    'Disallow: /checkout',
    'Disallow: /checkout/confirmation',
    `Sitemap: ${base}/sitemap.xml`
  ].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain' }
  });
};
