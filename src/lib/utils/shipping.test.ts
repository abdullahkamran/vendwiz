import { describe, it, expect } from 'vitest';
import { calcShipping, perItemRuleNote, shippingRulesFromStore, NO_SHIPPING, type ShippingRules } from './shipping';

const rules: ShippingRules = { ...NO_SHIPPING, flatRate: 200, perItemMinItems: 5, perItemFee: 10 };

describe('calcShipping', () => {
	it('charges only the flat rate up to the item limit', () => {
		expect(calcShipping(rules, 1000, 5)).toEqual({ fee: 200, perItemExtra: 0, free: false });
	});

	it('adds the per-item fee only for the items over the limit', () => {
		expect(calcShipping(rules, 1000, 6)).toEqual({ fee: 210, perItemExtra: 10, free: false });
		// flat 350, more than 5 items at 100 each: 7 items → 350 + 2 × 100
		expect(calcShipping({ ...rules, flatRate: 350, perItemFee: 100 }, 1000, 7).fee).toBe(550);
	});

	it('is free (per-item charge included) once the free-shipping threshold is reached', () => {
		const r = { ...rules, freeShippingThreshold: 5000 };
		expect(calcShipping(r, 5000, 10)).toEqual({ fee: 0, perItemExtra: 0, free: true });
		expect(calcShipping(r, 4999, 10).fee).toBe(250);
	});

	it('ignores a half-configured rule', () => {
		expect(calcShipping({ ...rules, perItemFee: null }, 100, 50).fee).toBe(200);
		expect(calcShipping({ ...rules, perItemMinItems: null }, 100, 50).fee).toBe(200);
	});

	it('applies to every order when the limit is 0', () => {
		expect(calcShipping({ ...rules, perItemMinItems: 0 }, 100, 2).fee).toBe(220);
	});
});

describe('shippingRulesFromStore', () => {
	it('reads the numeric columns', () => {
		expect(
			shippingRulesFromStore({
				shippingFee: '150.00',
				freeShippingThreshold: null,
				perItemShippingMinItems: 3,
				perItemShippingFee: '12.50',
				showPerItemShippingRule: false
			})
		).toEqual({ flatRate: 150, freeShippingThreshold: null, perItemMinItems: 3, perItemFee: 12.5, showPerItemRule: false });
	});
});

describe('perItemRuleNote', () => {
	it('explains the rule before it applies', () => {
		expect(perItemRuleNote(rules, 2, 100, 'Rs.')).toBe(
			'Orders of more than 5 items pay Rs. 10 extra for each additional item, as larger orders are heavier and cost more to deliver.'
		);
	});

	it('shows the amount once it applies', () => {
		expect(perItemRuleNote({ ...rules, perItemFee: 100 }, 7, 100, 'Rs.')).toBe(
			'Includes Rs. 200 for 2 extra items (Rs. 100 for each item over 5), as larger orders are heavier and cost more to deliver.'
		);
	});

	it('is hidden when the owner turned it off, or shipping is free', () => {
		expect(perItemRuleNote({ ...rules, showPerItemRule: false }, 6, 100, 'Rs.')).toBeNull();
		expect(perItemRuleNote({ ...rules, freeShippingThreshold: 50 }, 6, 100, 'Rs.')).toBeNull();
		expect(perItemRuleNote(NO_SHIPPING, 6, 100, 'Rs.')).toBeNull();
	});
});
