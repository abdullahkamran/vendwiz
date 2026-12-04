import { json } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { licenseKeys } from '$lib/server/db/schema';
import { sql } from 'drizzle-orm';
import { verifyCodeSchema } from '$lib/schemas/onboarding';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user) {
		return json({ error: 'Not authenticated' }, { status: 401 });
	}

	const body = await request.json().catch(() => null);
	const parsed = verifyCodeSchema.safeParse(body);

	if (!parsed.success) {
		return json({ error: parsed.error.issues[0].message }, { status: 400 });
	}

	const { code } = parsed.data;

	// Must exist and not already be redeemed. Case-insensitive: the input field displays text
	// uppercased, so a code typed in lowercase looks right but would not match exactly.
	const license = await db.query.licenseKeys.findFirst({
		where: sql`upper(${licenseKeys.code}) = upper(${code})`
	});

	if (!license) {
		return json({ error: 'Invalid license code' }, { status: 400 });
	}

	if (license.usedByStoreId) {
		return json({ error: 'This license code has already been used' }, { status: 400 });
	}

	return json({ valid: true });
};
