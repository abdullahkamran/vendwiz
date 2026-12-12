import { describe, it, expect } from 'vitest';
import { productSlugBase, withSlugSuffix, PRODUCT_SLUG_MAX } from './slug';

describe('productSlugBase', () => {
	it('lowercases and hyphenates the title', () => {
		expect(productSlugBase("Men's Classic T-Shirt")).toBe('mens-classic-t-shirt');
	});

	it('keeps accented letters without the accent', () => {
		expect(productSlugBase('Café Latte Mug!')).toBe('cafe-latte-mug');
	});

	it('trims stray hyphens', () => {
		expect(productSlugBase('  -- Hello --  ')).toBe('hello');
	});

	it('falls back for titles without Latin letters or digits', () => {
		expect(productSlugBase('لان سوٹ')).toBe('product');
		expect(productSlugBase('!!!')).toBe('product');
	});

	it('cuts long titles at a word boundary', () => {
		const s = productSlugBase('premium embroidered lawn three piece suit with chiffon dupatta and printed trouser summer collection');
		expect(s.length).toBeLessThanOrEqual(PRODUCT_SLUG_MAX);
		expect(s.endsWith('-')).toBe(false);
		expect(s.startsWith('premium-embroidered-lawn')).toBe(true);
	});
});

describe('withSlugSuffix', () => {
	it('adds a 4-character suffix', () => {
		expect(withSlugSuffix('red-shirt')).toMatch(/^red-shirt-[2-9a-z]{4}$/);
	});

	it('is deterministic for a given random source', () => {
		expect(withSlugSuffix('mug', () => 0)).toBe('mug-2222');
	});
});
