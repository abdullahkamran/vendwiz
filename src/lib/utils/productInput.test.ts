import { describe, it, expect } from 'vitest';
import { cleanProperties, cleanVariants, cleanProductBody } from './productInput';

describe('cleanProperties', () => {
	it('drops rows with no name and no value, keeps half-filled ones', () => {
		const rows = [{ name: '', value: ' ' }, { name: 'Material', value: 'Cotton' }, { name: 'Weight', value: '' }];
		expect(cleanProperties(rows)).toEqual([{ name: 'Material', value: 'Cotton' }, { name: 'Weight', value: '' }]);
	});
});

describe('cleanVariants', () => {
	it('drops a variant whose options are all empty', () => {
		const v = [{ name: '', options: [{ label: '', price_modifier: 0, stockQty: 4 }] }];
		expect(cleanVariants(v)).toEqual([]);
	});

	it('drops empty options and keeps filled ones', () => {
		const v = [{ name: 'Size', options: [{ label: 'S', stockQty: 2 }, { label: '  ', stockQty: 9 }] }];
		expect(cleanVariants(v)).toEqual([{ name: 'Size', options: [{ label: 'S', stockQty: 2 }] }]);
	});

	it('keeps a filled option even when the variant has no name (so the form can flag it)', () => {
		const v = [{ name: '', options: [{ label: 'Red' }] }];
		expect(cleanVariants(v)).toHaveLength(1);
	});
});

describe('cleanProductBody', () => {
	it('cleans variants and attributes on an API body and leaves other fields alone', () => {
		const out = cleanProductBody({
			title: 'Mug',
			attributes: [{ name: '', value: '' }],
			variants: [{ name: '', options: [{ label: '' }] }]
		}) as Record<string, unknown>;
		expect(out).toEqual({ title: 'Mug', attributes: [], variants: [] });
	});

	it('passes non-objects through', () => {
		expect(cleanProductBody(null)).toBe(null);
	});
});
