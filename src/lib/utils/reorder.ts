/** Returns a copy of `items` with the item at `from` moved to position `to` (used by drag-to-reorder lists). */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
	if (from === to || from < 0 || from >= items.length || to < 0 || to >= items.length) return items.slice();
	const next = items.slice();
	const [item] = next.splice(from, 1);
	next.splice(to, 0, item);
	return next;
}
