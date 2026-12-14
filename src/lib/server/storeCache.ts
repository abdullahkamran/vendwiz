import type { InferSelectModel } from 'drizzle-orm';
import type { stores } from '$lib/server/db/schema';

export type StoreRow = InferSelectModel<typeof stores>;

type Entry<T> = { value: T | null; expires: number };

export interface StoreCacheOptions {
	/** How long a lookup (including "no such store") is trusted before re-querying. */
	ttlMs?: number;
	/** Upper bound on cached keys; the oldest are dropped first. Guards against probes of random subdomains. */
	maxEntries?: number;
	now?: () => number;
}

/**
 * In-process cache of storefront lookups, keyed by subdomain (the slug in
 * `<slug>.<root domain>` and `/store/<slug>`), or by host for custom domains (`T` is then the
 * store's subdomain, so store edits only need to evict the subdomain entry).
 *
 * Misses are cached too, so unknown subdomains don't hit the database on every request.
 * Concurrent lookups for the same key share one query. Writes to a store must call
 * `invalidate()` (use `updateStore()` from `$lib/server/stores`, which does it for you);
 * the TTL is only a safety net for writes that bypass it.
 *
 * This is per process: it is correct while the app runs as a single instance. With several
 * instances, invalidation has to be broadcast (e.g. Postgres LISTEN/NOTIFY or Redis).
 */
export function createStoreCache<T = StoreRow>(
	load: (key: string) => Promise<T | null>,
	{ ttlMs = 60_000, maxEntries = 1000, now = Date.now }: StoreCacheOptions = {}
) {
	const entries = new Map<string, Entry<T>>();
	const inflight = new Map<string, Promise<T | null>>();

	function remember(key: string, value: T | null) {
		entries.delete(key); // re-insert so it becomes the newest
		entries.set(key, { value, expires: now() + ttlMs });
		while (entries.size > maxEntries) {
			const oldest = entries.keys().next().value as string;
			entries.delete(oldest);
		}
	}

	async function get(rawKey: string): Promise<T | null> {
		const key = rawKey.toLowerCase();
		if (!key) return null;

		const hit = entries.get(key);
		if (hit && hit.expires > now()) return hit.value;

		const pending = inflight.get(key);
		if (pending) return pending;

		const promise = load(key).then(
			(value) => {
				// Only store the result if nothing invalidated this key while the query ran,
				// otherwise we could put back the row from before the write.
				if (inflight.get(key) === promise) {
					inflight.delete(key);
					remember(key, value);
				}
				return value;
			},
			(err) => {
				if (inflight.get(key) === promise) inflight.delete(key);
				throw err;
			}
		);
		inflight.set(key, promise);
		return promise;
	}

	function invalidate(rawKey: string) {
		const key = rawKey.toLowerCase();
		entries.delete(key);
		inflight.delete(key);
	}

	function clear() {
		entries.clear();
		inflight.clear();
	}

	return { get, invalidate, clear, get size() { return entries.size; } };
}
