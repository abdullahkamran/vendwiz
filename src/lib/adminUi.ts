/**
 * Shared admin UI helpers, so the same status looks the same on every admin page.
 * Badge classes are defined in app.css (.adm-badge + colour modifier).
 */

const ORDER_STATUS_BADGE: Record<string, string> = {
	pending: 'adm-badge--amber',
	processing: 'adm-badge--blue',
	dispatched: 'adm-badge--violet',
	completed: 'adm-badge--green',
	cancelled: 'adm-badge--red'
};

/** Badge colour modifier for an order status, e.g. "adm-badge--amber". */
export function orderStatusBadge(status: string): string {
	return ORDER_STATUS_BADGE[status] ?? 'adm-badge--gray';
}

/** "pending" → "Pending". */
export function titleCase(value: string): string {
	return value.charAt(0).toUpperCase() + value.slice(1);
}
