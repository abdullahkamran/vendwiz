/**
 * Pure helper functions for VariantsEditor.svelte.
 *
 * Extracted into a separate module so they can be unit-tested without
 * mounting the Svelte component.
 */

export type VariantOption = {
	label: string;
	price_modifier: number;
	stockQty?: number;
	colorHex?: string;
	imageUrl?: string | null;
};

export type VariantRow = {
	id?: string;
	name: string;
	options: VariantOption[];
	sizeChartUrl?: string;
};

/**
 * Append a blank option to variant at index `vi`.
 * The new option is initialised with `stockQty: 0` so that the stock
 * input in the editor always has a defined starting value.
 */
export function addOption(rows: VariantRow[], vi: number): VariantRow[] {
	return rows.map((r, i) =>
		i === vi ? { ...r, options: [...r.options, { label: '', price_modifier: 0, stockQty: 0 }] } : r
	);
}

/** True when no variant group has any option yet (the product's own stock is still in use). */
function hasNoOptions(rows: VariantRow[]): boolean {
	return rows.every((r) => r.options.length === 0);
}

/**
 * Append a new variant group with one blank option.
 *
 * Once a product has variants its stock is the combined stock of the options, so when this
 * creates the product's first option, that option takes over the product's existing stock
 * (`productStock`). Otherwise the inventory would drop to 0 as soon as a variant is added.
 */
export function addVariant(rows: VariantRow[], productStock = 0): VariantRow[] {
	const stockQty = hasNoOptions(rows) ? Math.max(0, Math.floor(productStock) || 0) : 0;
	return [...rows, { name: '', options: [{ label: '', price_modifier: 0, stockQty }], sizeChartUrl: '' }];
}

/**
 * Like `addOption`, but when this creates the product's first option (every group was empty),
 * the option takes over the product's existing stock.
 */
export function addOptionCarryingStock(rows: VariantRow[], vi: number, productStock = 0): VariantRow[] {
	const first = hasNoOptions(rows);
	const next = addOption(rows, vi);
	if (!first) return next;
	const stockQty = Math.max(0, Math.floor(productStock) || 0);
	return next.map((r, i) => (i === vi ? { ...r, options: r.options.map((o) => ({ ...o, stockQty })) } : r));
}

/**
 * Update the stockQty of option `oi` inside variant `vi`.
 * The value is parsed as an integer and clamped to ≥ 0;
 * any non-numeric input (including empty string) resolves to 0.
 */
export function updateOptionStock(rows: VariantRow[], vi: number, oi: number, str: string): VariantRow[] {
	const stockQty = Math.max(0, parseInt(str, 10) || 0);
	return rows.map((r, i) =>
		i === vi
			? { ...r, options: r.options.map((o, j) => (j === oi ? { ...o, stockQty } : o)) }
			: r
	);
}

/**
 * Update the colorHex of option `oi` inside variant `vi`.
 *
 * Label auto-population rule (fixes the Zod min(1) rejection on save):
 *   - If the option's label is empty or was previously auto-filled (starts
 *     with '#'), replace it with the new hex value so the payload always
 *     carries a non-empty label.
 *   - If the user typed a custom name (e.g. "Red"), leave it untouched.
 */
export function updateOptionColorHex(rows: VariantRow[], vi: number, oi: number, colorHex: string): VariantRow[] {
	return rows.map((r, i) =>
		i === vi
			? {
					...r,
					options: r.options.map((o, j) => {
						if (j !== oi) return o;
						const label = !o.label || o.label.startsWith('#') ? colorHex : o.label;
						return { ...o, colorHex, label };
					})
			  }
			: r
	);
}
