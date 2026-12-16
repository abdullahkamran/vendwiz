import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { GET } from './+server';

const STORE = { id: 'st1' };

async function webp(width: number, height: number) {
	return sharp({ create: { width, height, channels: 3, background: '#cc3366' } }).webp().toBuffer();
}

async function get(path: string, image: Buffer | null, locals: object = { isStorefront: true, store: STORE }) {
	const fetch = async () => (image ? new Response(image as BodyInit) : new Response(null, { status: 404 }));
	return GET({ params: { path }, locals, fetch } as unknown as Parameters<typeof GET>[0]);
}

describe('GET /og-image/[...path]', () => {
	it.each([
		['products', 800, 1000],
		['slides', 2400, 1600],
		['branding', 64, 64]
	])('serves a %s upload as a 1200x630 JPEG', async (folder, w, h) => {
		const res = await get(`st1/${folder}/${folder}${w}.webp.jpg`, await webp(w, h));
		expect(res.status).toBe(200);
		expect(res.headers.get('Content-Type')).toBe('image/jpeg');
		const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
		expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', 1200, 630]);
	});

	it("refuses another store's upload", async () => {
		await expect(get('other/products/a.webp.jpg', await webp(10, 10))).rejects.toMatchObject({ status: 404 });
	});

	it('refuses paths that are not stored uploads', async () => {
		await expect(get('st1/../secret.jpg', await webp(10, 10))).rejects.toMatchObject({ status: 404 });
		await expect(get('st1/nope/a.webp.jpg', await webp(10, 10))).rejects.toMatchObject({ status: 404 });
	});

	it('refuses requests that are not on a storefront', async () => {
		await expect(get('st1/products/b.webp.jpg', await webp(10, 10), { isStorefront: false, store: STORE })).rejects.toMatchObject({ status: 404 });
	});

	it('404s when the upload is missing', async () => {
		await expect(get('st1/products/missing.webp.jpg', null)).rejects.toMatchObject({ status: 404 });
	});
});
