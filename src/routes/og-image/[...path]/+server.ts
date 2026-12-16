/**
 * Share images for link previews (WhatsApp, Facebook, X…): GET /og-image/<stored upload path>.jpg
 * returns that upload as a 1200×630 JPEG. Uploads are WebP of any shape, which some preview
 * crawlers skip or show as a small thumbnail; a fixed-size JPEG shows as the big card everywhere.
 * Pages point og:image here through ogImage() in $lib/seo.
 *
 * Only the current store's own uploads are served. Results are kept in a small in-memory cache:
 * upload paths never change content, so they are also cacheable forever downstream.
 */
import type { RequestHandler } from './$types';
import { error } from '@sveltejs/kit';
import sharp from 'sharp';
import { MEDIA_PATH, mediaUrl } from '$lib/media';
import { OG_IMAGE_HEIGHT as H, OG_IMAGE_WIDTH as W } from '$lib/seo';

const MAX_CACHED = 200;
const cache = new Map<string, Uint8Array>();

/** Images at least this much wider than tall fill the card; squarer ones are shown whole. */
const WIDE = 1.5;

/** A logo or icon: shown whole on white, at most this size, so a small icon isn't blown up blurry. */
const BRANDING_MAX = 480;

async function render(input: Buffer, folder: string): Promise<Uint8Array> {

	if (folder === 'branding') {
		const logo = await sharp(input)
			.resize(BRANDING_MAX, BRANDING_MAX, { fit: 'inside', withoutEnlargement: true })
			.png()
			.toBuffer();
		return sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } })
			.composite([{ input: logo, gravity: 'centre' }])
			.jpeg({ quality: 85, mozjpeg: true })
			.toBuffer();
	}

	// A wide image (a banner slide, a landscape photo) fills the card, losing little at the edges
	const { width = 0, height = 0 } = await sharp(input).metadata();
	if (height > 0 && width / height >= WIDE) {
		return sharp(input).resize(W, H, { fit: 'cover' }).flatten({ background: '#ffffff' }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
	}

	// Anything squarer (most product photos): the whole image centred on a blurred, enlarged copy
	// of itself, so nothing is cropped off and the card has no bare bars.
	const [background, foreground] = await Promise.all([
		sharp(input).resize(W, H, { fit: 'cover' }).flatten({ background: '#ffffff' }).blur(40).modulate({ brightness: 0.9 }).toBuffer(),
		sharp(input).resize(W, H, { fit: 'inside' }).flatten({ background: '#ffffff' }).toBuffer()
	]);
	return sharp(background)
		.composite([{ input: foreground, gravity: 'centre' }])
		.jpeg({ quality: 82, mozjpeg: true })
		.toBuffer();
}

export const GET: RequestHandler = async ({ params, locals, fetch }) => {
	const ref = params.path.replace(/\.jpg$/, '');
	const store = locals.store;
	if (!locals.isStorefront || !store || !MEDIA_PATH.test(ref) || !ref.startsWith(`${store.id}/`)) {
		throw error(404, 'Not found');
	}

	let jpeg = cache.get(ref);
	if (!jpeg) {
		const res = await fetch(mediaUrl(ref));
		if (!res.ok) throw error(404, 'Not found');
		try {
			jpeg = await render(Buffer.from(await res.arrayBuffer()), ref.split('/')[1]);
		} catch {
			throw error(404, 'Not found');
		}
		if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value!);
		cache.set(ref, jpeg);
	}

	return new Response(jpeg as BodyInit, {
		headers: {
			'Content-Type': 'image/jpeg',
			'Cache-Control': 'public, max-age=31536000, immutable'
		}
	});
};
