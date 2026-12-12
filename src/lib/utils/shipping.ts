/**
 * Shipping fee for an order. Shared by the cart, checkout, the admin preview and the checkout API
 * (which is what actually charges it), so the customer always sees the amount they will pay.
 *
 *   fee = flat rate + per-item fee × (items over perItemMinItems)
 *
 * e.g. flat 350, more than 5 items at 100 each: 7 items → 350 + 2 × 100 = 550.
 *
 * Reaching the free-shipping threshold makes the whole fee zero, per-item charge included.
 */
export type ShippingRules = {
	flatRate: number;
	freeShippingThreshold: number | null;
	/** Items up to this count ship at the flat rate; each item beyond it adds perItemFee. null = rule off. */
	perItemMinItems: number | null;
	perItemFee: number | null;
	/** Explain the per-item charge to customers in the cart and at checkout. */
	showPerItemRule: boolean;
};

export const NO_SHIPPING: ShippingRules = {
	flatRate: 0,
	freeShippingThreshold: null,
	perItemMinItems: null,
	perItemFee: null,
	showPerItemRule: true
};

type StoreShippingColumns = {
	shippingFee: string | number | null;
	freeShippingThreshold: string | number | null;
	perItemShippingMinItems?: number | null;
	perItemShippingFee?: string | number | null;
	showPerItemShippingRule?: boolean | null;
};

const num = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? null : Number(v));

export function shippingRulesFromStore(store: StoreShippingColumns): ShippingRules {
	return {
		flatRate: num(store.shippingFee) ?? 0,
		freeShippingThreshold: num(store.freeShippingThreshold),
		perItemMinItems: store.perItemShippingMinItems ?? null,
		perItemFee: num(store.perItemShippingFee),
		showPerItemRule: store.showPerItemShippingRule ?? true
	};
}

/** The per-item rule is set up (both numbers given, fee above zero). */
export function hasPerItemRule(rules: ShippingRules): boolean {
	return rules.perItemMinItems !== null && rules.perItemFee !== null && rules.perItemFee > 0;
}

export type ShippingBreakdown = {
	/** Total shipping charged */
	fee: number;
	/** Part of `fee` that comes from the per-item rule (0 when it doesn't apply) */
	perItemExtra: number;
	/** Free-shipping threshold reached */
	free: boolean;
};

export function calcShipping(rules: ShippingRules, subtotal: number, itemCount: number): ShippingBreakdown {
	if (rules.freeShippingThreshold !== null && subtotal >= rules.freeShippingThreshold) {
		return { fee: 0, perItemExtra: 0, free: true };
	}
	const extraItems = hasPerItemRule(rules) ? Math.max(0, itemCount - (rules.perItemMinItems as number)) : 0;
	const perItemExtra = round2((rules.perItemFee as number) * extraItems);
	return { fee: round2(rules.flatRate + perItemExtra), perItemExtra, free: false };
}

/**
 * Line shown under "Shipping" in the cart and at checkout, or null when there is nothing to say
 * (rule off, hidden by the owner, or shipping is free).
 */
export function perItemRuleNote(
	rules: ShippingRules,
	itemCount: number,
	subtotal: number,
	currencySymbol: string
): string | null {
	if (!hasPerItemRule(rules) || !rules.showPerItemRule) return null;
	const { perItemExtra, free } = calcShipping(rules, subtotal, itemCount);
	if (free) return null;
	const money = (n: number) => `${currencySymbol} ${n.toLocaleString()}`.trim();
	const min = rules.perItemMinItems as number;
	const fee = rules.perItemFee as number;
	const why = 'larger orders are heavier and cost more to deliver';
	if (perItemExtra > 0) {
		const extra = itemCount - min;
		return `Includes ${money(perItemExtra)} for ${extra} extra ${extra === 1 ? 'item' : 'items'} (${money(fee)} for each item over ${min}), as ${why}.`;
	}
	return `Orders of more than ${min} ${min === 1 ? 'item' : 'items'} pay ${money(fee)} extra for each additional item, as ${why}.`;
}

function round2(n: number): number {
	return Math.round(n * 100) / 100;
}
