import { describe, it, expect } from 'vitest';
import { categoryOptions, categoryLabel } from './categoryOptions';

const cats = [
	{ id: 'c1', name: 'C', parentId: 'a' },
	{ id: 'a', name: 'A', parentId: null },
	{ id: 'b', name: 'B', parentId: null },
	{ id: 'c2', name: 'C', parentId: 'b' },
	{ id: 'o', name: 'Orphan', parentId: 'gone' }
];

describe('categoryOptions', () => {
	it('lists parents followed by their subcategories, labelled with the parent', () => {
		expect(categoryOptions(cats)).toEqual([
			{ id: 'a', label: 'A' },
			{ id: 'c1', label: 'A › C' },
			{ id: 'b', label: 'B' },
			{ id: 'c2', label: 'B › C' },
			{ id: 'o', label: 'Orphan' }
		]);
	});
});

describe('categoryLabel', () => {
	it('prefixes subcategories with their parent', () => {
		expect(categoryLabel(cats, 'c2')).toBe('B › C');
		expect(categoryLabel(cats, 'a')).toBe('A');
		expect(categoryLabel(cats, null)).toBe('');
		expect(categoryLabel(cats, 'missing')).toBe('');
	});
});
