import { describe, it, expect, vi } from 'vitest';
import { createStoreCache, type StoreRow } from './storeCache';

const row = (subdomain: string, name = subdomain) => ({ id: subdomain, subdomain, name }) as StoreRow;

function setup(opts: { ttlMs?: number; maxEntries?: number } = {}) {
	let t = 0;
	const db = new Map<string, StoreRow>();
	const load = vi.fn(async (s: string) => db.get(s) ?? null);
	const cache = createStoreCache(load, { ...opts, now: () => t });
	return { cache, db, load, advance: (ms: number) => (t += ms) };
}

describe('createStoreCache', () => {
	it('serves repeat lookups from memory', async () => {
		const { cache, db, load } = setup();
		db.set('shop', row('shop'));
		expect((await cache.get('shop'))?.name).toBe('shop');
		expect((await cache.get('shop'))?.name).toBe('shop');
		expect(load).toHaveBeenCalledTimes(1);
	});

	it('caches misses so unknown subdomains do not re-query', async () => {
		const { cache, load } = setup();
		expect(await cache.get('nope')).toBeNull();
		expect(await cache.get('nope')).toBeNull();
		expect(load).toHaveBeenCalledTimes(1);
	});

	it('treats the key case-insensitively', async () => {
		const { cache, db, load } = setup();
		db.set('shop', row('shop'));
		await cache.get('Shop');
		expect((await cache.get('SHOP'))?.id).toBe('shop');
		expect(load).toHaveBeenCalledWith('shop');
		expect(load).toHaveBeenCalledTimes(1);
	});

	it('re-queries after the TTL', async () => {
		const { cache, db, load, advance } = setup({ ttlMs: 1000 });
		db.set('shop', row('shop', 'old'));
		await cache.get('shop');
		db.set('shop', row('shop', 'new'));
		advance(999);
		expect((await cache.get('shop'))?.name).toBe('old');
		advance(2);
		expect((await cache.get('shop'))?.name).toBe('new');
		expect(load).toHaveBeenCalledTimes(2);
	});

	it('invalidate() makes the next lookup see the write', async () => {
		const { cache, db } = setup();
		await cache.get('shop'); // cached miss
		db.set('shop', row('shop'));
		cache.invalidate('shop');
		expect((await cache.get('shop'))?.id).toBe('shop');
	});

	it('shares one query between concurrent lookups', async () => {
		const { cache, db, load } = setup();
		db.set('shop', row('shop'));
		const [a, b, c] = await Promise.all([cache.get('shop'), cache.get('shop'), cache.get('shop')]);
		expect(a).toBe(b);
		expect(b).toBe(c);
		expect(load).toHaveBeenCalledTimes(1);
	});

	it('does not cache a result that was in flight when the key was invalidated', async () => {
		let release!: (v: StoreRow) => void;
		const load = vi
			.fn<(s: string) => Promise<StoreRow | null>>()
			.mockImplementationOnce(() => new Promise((r) => (release = r)))
			.mockResolvedValue(row('shop', 'new'));
		const cache = createStoreCache(load);

		const stale = cache.get('shop');
		cache.invalidate('shop'); // a write lands while the first query is running
		release(row('shop', 'old'));
		expect((await stale)?.name).toBe('old');

		expect((await cache.get('shop'))?.name).toBe('new');
		expect(load).toHaveBeenCalledTimes(2);
	});

	it('does not cache errors', async () => {
		const load = vi
			.fn<(s: string) => Promise<StoreRow | null>>()
			.mockRejectedValueOnce(new Error('db down'))
			.mockResolvedValue(row('shop'));
		const cache = createStoreCache(load);
		await expect(cache.get('shop')).rejects.toThrow('db down');
		expect((await cache.get('shop'))?.id).toBe('shop');
	});

	it('evicts the oldest keys beyond maxEntries', async () => {
		const { cache, load } = setup({ maxEntries: 2 });
		await cache.get('a');
		await cache.get('b');
		await cache.get('c');
		expect(cache.size).toBe(2);
		await cache.get('a');
		expect(load).toHaveBeenCalledTimes(4); // 'a' was evicted and re-queried
	});
});
