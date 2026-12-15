type Cat = { id: string; name: string; parentId: string | null };

/** Separator between a parent category and its subcategory in labels, e.g. "Men › Shoes". */
export const CATEGORY_SEP = ' › ';

/**
 * Categories as choices for a select: each top-level category followed by its subcategories,
 * which are labelled with their parent ("A › C") so same-named subcategories under different
 * parents can be told apart. Keeps the incoming order within each level. A subcategory whose
 * parent is missing is listed on its own, after the rest.
 */
export function categoryOptions<T extends Cat>(cats: T[]): { id: string; label: string }[] {
	const byId = new Map(cats.map((c) => [c.id, c]));
	const out: { id: string; label: string }[] = [];
	const placed = new Set<string>();
	for (const c of cats) {
		if (c.parentId && byId.has(c.parentId)) continue;
		out.push({ id: c.id, label: c.name });
		placed.add(c.id);
		for (const child of cats) {
			if (child.parentId === c.id) {
				out.push({ id: child.id, label: c.name + CATEGORY_SEP + child.name });
				placed.add(child.id);
			}
		}
	}
	for (const c of cats) if (!placed.has(c.id)) out.push({ id: c.id, label: categoryLabel(cats, c.id) });
	return out;
}

/** A category's name, prefixed with its parent's name when it is a subcategory ("A › C"). */
export function categoryLabel<T extends Cat>(cats: T[], id: string | null): string {
	if (!id) return '';
	const c = cats.find((x) => x.id === id);
	if (!c) return '';
	const parent = c.parentId ? cats.find((x) => x.id === c.parentId) : undefined;
	return parent ? parent.name + CATEGORY_SEP + c.name : c.name;
}
