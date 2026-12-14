import { describe, it, expect } from 'vitest';
import { moveItem } from './reorder';

describe('moveItem', () => {
	it('moves an item down and up', () => {
		expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
		expect(moveItem(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
	});
	it('returns an unchanged copy for out-of-range or same positions', () => {
		const items = ['a', 'b'];
		expect(moveItem(items, 1, 1)).toEqual(items);
		expect(moveItem(items, 5, 0)).toEqual(items);
		expect(moveItem(items, 0, 1)).not.toBe(items);
	});
});
