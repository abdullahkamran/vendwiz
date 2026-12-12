export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
}

/** Longest slug taken from a product title, before any "-xxxx" suffix. */
export const PRODUCT_SLUG_MAX = 60;

/**
 * URL slug for a product, made from its title: "Café Latte Mug!" → "cafe-latte-mug". Accents are
 * dropped rather than the whole letter; titles with no Latin letters or digits (e.g. Urdu) give
 * "product". Cut at a word boundary to at most PRODUCT_SLUG_MAX characters.
 */
export function productSlugBase(title: string): string {
  let s = slugify(title.normalize('NFKD').replace(/[̀-ͯ]/g, '')).replace(/^-+|-+$/g, '');
  if (s.length > PRODUCT_SLUG_MAX) {
    s = s.slice(0, PRODUCT_SLUG_MAX);
    const cut = s.lastIndexOf('-');
    if (cut > PRODUCT_SLUG_MAX / 2) s = s.slice(0, cut);
    s = s.replace(/-+$/, '');
  }
  return s || 'product';
}

// No look-alike characters (0/o, 1/l/i), so a slug read aloud or typed from a screenshot still works
const SUFFIX_CHARS = '23456789abcdefghjkmnpqrstuvwxyz';

/** base + "-" + 4 random characters (31^4 ≈ 920k combinations per title), e.g. "red-shirt-k7p2". */
export function withSlugSuffix(base: string, random: () => number = Math.random): string {
  let suffix = '';
  for (let i = 0; i < 4; i++) suffix += SUFFIX_CHARS[Math.floor(random() * SUFFIX_CHARS.length)];
  return `${base}-${suffix}`;
}
