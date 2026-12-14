/**
 * Drops the rows a store owner added in the product form but left empty, so they are treated
 * as never added. Used by the admin form (for validation and the stock figure) and by the
 * product API (before validation), so an empty row is never saved.
 *
 * - Property: empty when both name and value are blank. A half-filled one is kept (and flagged).
 * - Variant option: empty when its label is blank.
 * - Variant: dropped when none of its options are filled in.
 */

const blank = (v: unknown) => typeof v !== 'string' || !v.trim();

export function isEmptyProperty(a: { name?: unknown; value?: unknown }): boolean {
	return blank(a.name) && blank(a.value);
}

export function cleanProperties<T extends { name?: unknown; value?: unknown }>(attributes: T[]): T[] {
	return attributes.filter((a) => !isEmptyProperty(a));
}

export function isEmptyOption(o: { label?: unknown }): boolean {
	return blank(o.label);
}

export function cleanVariants<O extends { label?: unknown }, V extends { options: O[] }>(variants: V[]): V[] {
	return variants
		.map((v) => ({ ...v, options: (v.options ?? []).filter((o) => !isEmptyOption(o)) }))
		.filter((v) => v.options.length > 0);
}

/** Applies the cleanups above to a raw product API body, before schema validation. */
export function cleanProductBody(body: unknown): unknown {
	if (!body || typeof body !== 'object') return body;
	const b = body as Record<string, unknown>;
	return {
		...b,
		...(Array.isArray(b.attributes) && {
			attributes: cleanProperties(b.attributes.filter((a) => a && typeof a === 'object'))
		}),
		...(Array.isArray(b.variants) && {
			variants: cleanVariants(
				b.variants
					.filter((v) => v && typeof v === 'object')
					.map((v) => ({ ...v, options: Array.isArray(v.options) ? v.options.filter((o: unknown) => o && typeof o === 'object') : [] }))
			)
		})
	};
}
