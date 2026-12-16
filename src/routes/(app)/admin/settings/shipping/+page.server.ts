import { fail } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { stores } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { updateStore } from '$lib/server/stores';
import { COUNTRIES } from '$lib/countries';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const store = await db.query.stores.findFirst({
		where: eq(stores.ownerId, locals.user!.id)
	});
	return { store: store! };
};

export const actions: Actions = {
	update: async ({ request, locals }) => {
		try {
			const data = await request.formData();

			const shippingFeeStr = data.get('shippingFee') as string;
			const freeShippingThresholdStr = data.get('freeShippingThreshold') as string;
			const taxRateStr = data.get('taxRate') as string;
			const taxLabel = (data.get('taxLabel') as string)?.trim() || 'Tax';

			const shippingFee = shippingFeeStr ? parseFloat(shippingFeeStr) : 0;
			const freeShippingThreshold = freeShippingThresholdStr ? parseFloat(freeShippingThresholdStr) : null;
			// Tax rate stored as decimal (e.g. 17% → 0.17)
			const taxRatePercent = taxRateStr ? parseFloat(taxRateStr) : 0;
			const taxRate = taxRatePercent / 100;

			// Per-item charge for large orders: both fields filled = on, both blank = off
			const minItemsStr = (data.get('perItemShippingMinItems') as string)?.trim() ?? '';
			const perItemFeeStr = (data.get('perItemShippingFee') as string)?.trim() ?? '';
			let perItemShippingMinItems: number | null = null;
			let perItemShippingFee: string | null = null;
			if (minItemsStr || perItemFeeStr) {
				const minItems = Number(minItemsStr);
				const fee = Number(perItemFeeStr);
				if (!minItemsStr || !Number.isInteger(minItems) || minItems < 0) {
					return fail(400, { success: false, error: 'Enter the number of items (a whole number, 0 or more) for the per-item charge, or clear both fields to turn it off.' });
				}
				if (!perItemFeeStr || !Number.isFinite(fee) || fee <= 0) {
					return fail(400, { success: false, error: 'Enter a per-item charge above 0, or clear both fields to turn it off.' });
				}
				perItemShippingMinItems = minItems;
				perItemShippingFee = fee.toFixed(2);
			}
			const showPerItemShippingRule = data.get('showPerItemShippingRule') === 'on';

			// Where the store ships and its return window, for Google's shipping / return details
			const country = ((data.get('country') as string) ?? '').trim().toUpperCase() || null;
			if (country && !COUNTRIES.some((c) => c.iso === country)) {
				return fail(400, { success: false, error: 'Choose a country from the list.' });
			}
			const returnDaysStr = ((data.get('returnDays') as string) ?? '').trim();
			let returnDays: number | null = null;
			if (returnDaysStr) {
				returnDays = Number(returnDaysStr);
				if (!Number.isInteger(returnDays) || returnDays < 0 || returnDays > 365) {
					return fail(400, { success: false, error: 'Enter the return window as a whole number of days from 0 to 365, or leave it blank.' });
				}
			}

			await updateStore({ ownerId: locals.user!.id }, {
				shippingFee: shippingFee.toFixed(2),
				freeShippingThreshold: freeShippingThreshold !== null ? freeShippingThreshold.toFixed(2) : null,
				perItemShippingMinItems,
				perItemShippingFee,
				showPerItemShippingRule,
				taxRate: taxRate.toFixed(4),
				taxLabel,
				country,
				returnDays
			});

			return { success: true, error: null };
		} catch (e) {
			return { success: false, error: e instanceof Error ? e.message : 'Failed to save settings' };
		}
	}
};
